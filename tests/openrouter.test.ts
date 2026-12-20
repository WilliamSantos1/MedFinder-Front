import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createProvider } from '../server/ai/factory.js';
import { createOpenRouterProvider } from '../server/ai/openrouter.js';
import { demoProvider } from '../server/ai/demo.js';
import { buildApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { connectDatabase, type Database } from '../server/db/database.js';
import { migrate } from '../server/db/migrations.js';
import { setupConnected } from '../server/services/setup.js';
import { chatResponseSchema } from '../shared/contracts.js';

const key = 'test-token-unused-outside-mocks';
const env = { NODE_ENV: 'test', AI_PROVIDER: 'openrouter', OPENROUTER_API_KEY: key };
const config = readConfig({ ...env, DATA_DIR: 'memory://', CHAT_RATE_LIMIT: '120' });
const api = 'https://openrouter.ai/api/v1';
const json = (value: unknown, status = 200) => Response.json(value, { status });
const response = {
  intent: 'care',
  urgency: 'routine',
  specialty: { name: 'Dermatologia' },
  questions: [],
  reply: 'Dermatologia pode avaliar as manchas e as bolinhas na pele.',
};
const completion = (value: unknown = response) =>
  json({
    choices: [
      { finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(value) } },
    ],
  });
const example = {
  message: 'Manchas vermelhas e bolinhas na pele desde ontem, sem outros sintomas.',
  history: [],
};
const mock = vi.fn<typeof fetch>(async (url, init) => {
  if (String(url) === api + '/key') return json({ data: { label: 'test-key' } });
  if (String(url) === api + '/chat/completions') return completion();
  if (String(url) === api + '/embeddings') {
    const input = JSON.parse(String(init?.body)).input;
    const vectors = await demoProvider.embed(input);
    return json({ data: vectors.map((embedding, index) => ({ index, embedding })).reverse() });
  }
  throw new Error('URL inesperada.');
});
const provider = createOpenRouterProvider(config, mock);
beforeEach(() => {
  mock.mockClear();
});
it('exige chave no backend, usa diretório isolado e aceita o modelo selecionado', () => {
  expect(() => readConfig({ ...env, OPENROUTER_API_KEY: ' ' })).toThrow('OPENROUTER_API_KEY');
  expect(readConfig(env)).toMatchObject({
    DATA_DIR: './.data/openrouter',
    AUTO_SEED: false,
    ALLOW_DEMO_DATA: false,
  });
  expect(createProvider(readConfig({ ...env, OPENROUTER_MODEL: 'empresa/modelo' }))).toMatchObject({
    mode: 'openrouter',
    modelName: 'empresa/modelo',
  });
  expect(readConfig({}).AI_PROVIDER).toBe('ollama');
});
it('verifica autenticação sem gerar texto ou consumir uma consulta de chat', async () => {
  await provider.checkAvailability!();
  expect(mock).toHaveBeenCalledExactlyOnceWith(
    api + '/key',
    expect.objectContaining({ method: 'GET', body: undefined, redirect: 'error' }),
  );
});
it('envia contexto delimitado e formato estrito apenas ao endpoint previsto', async () => {
  const result = await provider.generate({
    ...example,
    history: ['Contato de teste teste@example.com'],
    specialties: [{ id: 'dermatologia', name: 'Dermatologia' }],
  });
  expect(result).toMatchObject(response);
  const [url, init] = mock.mock.calls[0];
  expect(url).toBe(api + '/chat/completions');
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer ' + key);
  expect(init?.redirect).toBe('error');
  const payload = JSON.parse(String(init?.body));
  expect(String(init?.body)).not.toContain(key);
  expect(String(init?.body)).not.toContain('teste@example.com');
  expect(payload).toMatchObject({
    model: 'openai/gpt-4.1-mini',
    stream: false,
    provider: { require_parameters: true, data_collection: 'deny' },
    response_format: { type: 'json_schema', json_schema: { strict: true } },
  });
  expect(JSON.parse(payload.messages[1].content)).toMatchObject({
    currentMessage: example.message,
    candidateSpecialties: ['Dermatologia'],
  });
});
it('valida a associação entre texto e tópico da pergunta', async () => {
  mock.mockResolvedValueOnce(
    completion({
      ...response,
      reply: 'Conte um pouco mais.',
      specialty: null,
      questions: [{ topic: 'onset_duration', text: 'Quando começou?' }],
    }),
  );
  expect(await provider.generate(example)).toMatchObject({
    questions: ['onset_duration'],
    wording: ['Quando começou?'],
  });
});
it.each([
  [401, 'invalid_key'],
  [402, 'credits'],
  [403, 'forbidden'],
  [404, 'incompatible'],
  [408, 'timeout'],
  [429, 'rate_limit'],
  [503, 'http'],
] as const)(
  'trata HTTP %i sem expor dados nem repetir uma chamada cobrada',
  async (status, code) => {
    mock.mockResolvedValueOnce(json({ error: { message: key } }, status));
    await expect(provider.generate(example)).rejects.toMatchObject({
      code,
      message: expect.not.stringContaining(key),
    });
    expect(mock).toHaveBeenCalledTimes(1);
  },
);
it('recusa resposta incompleta, vazamento de chave, recusa, JSON inválido e falha dentro de HTTP 200', async () => {
  for (const raw of [
    json({ choices: [{ finish_reason: 'length', message: { content: '{}' } }] }),
    completion({ ...response, reply: key }),
    json({ choices: [{ finish_reason: 'stop', message: { content: null, refusal: 'blocked' } }] }),
    completion({ urgency: 'routine' }),
    new Response('upstream message ' + key),
    json({ error: { code: 401, message: key } }),
  ]) {
    mock.mockResolvedValueOnce(raw);
    await expect(provider.generate(example)).rejects.toMatchObject({
      message: expect.not.stringContaining(key),
    });
  }
});
it('distingue rede e tempo excedido sem refletir detalhes do transporte', async () => {
  mock.mockRejectedValueOnce(new Error(key));
  await expect(provider.generate(example)).rejects.toMatchObject({
    code: 'offline',
    message: expect.not.stringContaining(key),
  });
  mock.mockRejectedValueOnce(new DOMException(key, 'TimeoutError'));
  await expect(provider.generate(example)).rejects.toMatchObject({
    code: 'timeout',
    message: expect.not.stringContaining(key),
  });
});
it('reordena e valida vetores, modelo e dimensões do índice', async () => {
  const texts = ['Joelho', 'Olho'];
  expect(await provider.embed(texts)).toEqual(await demoProvider.embed(texts));
  expect(JSON.parse(String(mock.mock.calls[0][1]?.body))).toMatchObject({
    input: texts,
    model: 'openai/text-embedding-3-small',
    dimensions: 1536,
  });
  for (const data of [
    [],
    [{ index: 1, embedding: [1] }],
    [{ index: 0, embedding: Array(1536).fill(0) }],
    [{ index: 1, embedding: Array(1536).fill(1) }],
  ]) {
    mock.mockResolvedValueOnce(json({ data }));
    await expect(provider.embed(['teste'])).rejects.toMatchObject({ code: 'invalid_output' });
  }
});

describe('MedFinder com transporte OpenRouter simulado e banco real em memória', () => {
  let db: Database;
  let app: Awaited<ReturnType<typeof buildApp>>;
  beforeAll(async () => {
    db = await connectDatabase(config);
    await migrate(db);
    const setup = await setupConnected(db, config, provider);
    expect(setup.ragAvailable).toBe(true);
    app = await buildApp(config, db, provider);
  });
  afterAll(async () => {
    await app?.close();
    await db?.close();
  });
  const send = (message: string, consent = false) =>
    app.inject({ method: 'POST', url: '/api/chat', payload: { message, consent } });
  it('expõe só o modo e a necessidade de consentimento, sem chave', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/catalog' });
    expect(res.json()).toMatchObject({ mode: 'openrouter', requiresConsent: true });
    expect(res.body).not.toContain(key);
    expect(mock).not.toHaveBeenCalled();
  });
  it('bloqueia envio sem consentimento e mantém alerta, memória e catálogo locais', async () => {
    const res = await send(example.message);
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch(/OpenRouter/);
    expect((await send('Não consigo respirar')).json().mode).toBe('safety');
    expect((await send('Quais clínicas de Dermatologia aceitam Unimed?')).json().mode).toBe(
      'catalog',
    );
    expect((await send('Qual a idade que falei?')).json().processing?.inference).toBe('skipped');
    expect(mock).not.toHaveBeenCalled();
  });
  it('mantém a especialidade, envia só o catálogo ao embedding e registra uso de IA', async () => {
    const res = await send(example.message, true);
    expect(res.statusCode).toBe(200);
    const result = chatResponseSchema.parse(res.json());
    expect(result).toMatchObject({
      mode: 'openrouter',
      specialty: { id: 'dermatologia' },
      ragStatus: 'available',
      processing: { inference: 'completed', model: 'openai/gpt-4.1-mini', referralByModel: true },
    });
    expect(result.clinics.length).toBeGreaterThan(0);
    expect(mock.mock.calls.map(([url]) => url)).toEqual([
      api + '/chat/completions',
      api + '/embeddings',
    ]);
    expect(String(mock.mock.calls[1][1]?.body)).not.toMatch(/manchas|bolinhas|pele desde/i);
    expect(res.body).not.toContain(key);
  });
  it('não troca silenciosamente para o modo de demonstração ou para o Ollama', async () => {
    mock.mockResolvedValueOnce(json({ error: { message: key } }, 402));
    const res = await send(example.message, true);
    expect(chatResponseSchema.parse(res.json())).toMatchObject({
      status: 'llm_unavailable',
      processing: { inference: 'failed', errorCode: 'credits' },
      clinics: [],
      specialty: null,
    });
    expect(res.body).not.toContain(key);
    expect(mock).toHaveBeenCalledOnce();
  });
});
