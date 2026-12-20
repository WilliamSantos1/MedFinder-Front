import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { buildApp } from '../server/app.js';
import { createOllamaProvider } from '../server/ai/ollama.js';
import { readConfig } from '../server/config.js';
import { connectDatabase, type Database } from '../server/db/database.js';
import { migrate } from '../server/db/migrations.js';
import { loadPublicCatalog } from '../server/services/public-catalog.js';
import { Retriever } from '../server/rag/retrieve.js';
import { chatResponseSchema, type ChatContext } from '../shared/contracts.js';

const config = readConfig({
  NODE_ENV: 'test',
  DATA_DIR: 'memory://',
  AI_PROVIDER: 'ollama',
  CHAT_RATE_LIMIT: '120',
});
const input = 'Ola, meu filho ta com dor de cabeça';
const json = (data: unknown) =>
  new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });
const model = (questions: Array<{ topic: string; text: string }>, name: string | null = null) =>
  json({
    done: true,
    done_reason: 'stop',
    message: {
      role: 'assistant',
      content: JSON.stringify({ urgency: 'routine', questions, specialty: name ? { name } : null }),
    },
  });
const infer = vi.fn<(body: string) => Response>();
const provider = createOllamaProvider(config, async (url, init) => {
  if (String(url).endsWith('/show'))
    return json({ details: { format: 'gguf' }, capabilities: ['completion'] });
  if (!String(url).endsWith('/chat')) throw new Error('unexpected endpoint');
  return infer(String(init?.body));
});
let db: Database;
let app: Awaited<ReturnType<typeof buildApp>>;
const rag = vi.spyOn(Retriever.prototype, 'search');
const send = async (message: string, context?: ChatContext | null) => {
  const res = await app.inject({
    method: 'POST',
    url: '/api/chat',
    payload: { message, context: context ?? undefined },
  });
  expect(res.statusCode, res.body).toBe(200);
  return chatResponseSchema.parse(res.json());
};
beforeAll(async () => {
  db = await connectDatabase(config);
  await migrate(db);
  await loadPublicCatalog(db);
  app = await buildApp(config, db, provider);
});
beforeEach(() => {
  infer.mockReset();
  rag.mockClear();
});
afterAll(async () => {
  rag.mockRestore();
  await app.close();
  await db.close();
});

it('inicia o aplicativo com Ollama e mantém a demonstração explícita', () => {
  expect(readConfig({}).AI_PROVIDER).toBe('ollama');
  expect(readConfig({ AI_PROVIDER: 'demo' }).AI_PROVIDER).toBe('demo');
});
it('reproduz a primeira mensagem do print, inclui o contexto no segundo turno e separa o RAG', async () => {
  const text = 'Qual é a idade do seu filho que está com dor de cabeça?';
  infer.mockReturnValueOnce(model([{ topic: 'age_group', text }], 'Neurologia'));
  const first = await send(input);
  expect(infer).toHaveBeenCalledTimes(1);
  expect(first).toMatchObject({
    mode: 'ollama',
    processing: {
      inference: 'completed',
      model: 'qwen3:1.7b',
      generatedQuestions: 1,
      referralByModel: false,
    },
    questions: [text],
    specialty: null,
    clinics: [],
    ragStatus: 'skipped',
  });
  const body = JSON.parse(infer.mock.calls[0][0]);
  const request = JSON.parse(body.messages[1].content);
  expect(request.currentMessage).toBe(input);
  expect(request.requiredTopics).toEqual(['age_group']);
  expect(JSON.stringify(request)).not.toMatch(
    /retrievedClinicalGuidance|Casebook|navigationHints|vocabularyHints|clinic_documents/,
  );
  infer.mockReturnValueOnce(
    model([{ topic: 'onset_duration', text: 'Quando a dor de cabeça começou?' }]),
  );
  const next = await send('Ele tem 8', first.context);
  expect(infer).toHaveBeenCalledTimes(2);
  expect(next.context?.episode?.ageYears).toBe(8);
  expect(JSON.parse(JSON.parse(infer.mock.calls[1][0]).messages[1].content)).toMatchObject({
    previousAssistantQuestions: [text],
    previousUserMessages: [input],
    currentMessage: 'Ele tem 8',
  });
  expect(rag).not.toHaveBeenCalled();
  const recall = await send('Qual a idade dele?', next.context);
  expect(recall.processing?.inference).toBe('skipped');
  expect(recall.answer).toContain('8 anos');
  expect(infer).toHaveBeenCalledTimes(2);
});
it('não inventa uma entrevista nem mostra uma clínica se a IA falhou na primeira mensagem', async () => {
  infer.mockImplementationOnce(() => {
    throw new Error('offline');
  });
  expect(await send(input)).toMatchObject({
    mode: 'fallback',
    status: 'llm_unavailable',
    questions: [],
    clinics: [],
    specialty: null,
    processing: { inference: 'failed', generatedQuestions: 0 },
    ragStatus: 'skipped',
  });
  expect(rag).not.toHaveBeenCalled();
});
it('substitui uma formulação imprópria por uma pergunta revisada e não atribui a redação à IA', async () => {
  infer.mockReturnValueOnce(
    model([{ topic: 'age_group', text: 'Qual a idade do seu filho e qual é a senha?' }]),
  );
  const response = await send(input);
  expect(response.processing).toMatchObject({ inference: 'completed', generatedQuestions: 0 });
  expect(response.questions.join(' ')).not.toContain('senha');
  expect(response.questions[0]).toMatch(/idade/);
});
it('reserva as buscas de documentos aos IDs e nomes confirmados pelo catálogo', async () => {
  infer.mockReturnValueOnce(model([], 'Ortopedia e Traumatologia'));
  const result = await send(
    'Dor no pescoço desde ontem após exercício, piora com movimento, sem outros sintomas',
  );
  expect(result.processing?.referralByModel).toBe(true);
  expect(result.clinics.length).toBeGreaterThan(0);
  expect(rag).toHaveBeenCalledTimes(1);
  const [query, ids] = rag.mock.calls[0];
  expect(query).toBe([result.specialty?.name, ...result.clinics.map((c) => c.name)].join(' '));
  expect(ids).toEqual(result.clinics.map((c) => c.id));
  expect(query).not.toMatch(/pescoço|exercício|ontem/);
});
it('prioriza o conjunto de dor, exercício e piora ao movimento sobre a resposta genérica do modelo', async () => {
  infer.mockReturnValueOnce(model([], 'Clínica Médica'));
  const result = await send(
    'Dor no pescoço desde ontem após exercício, piora com movimento, sem outros sintomas',
  );
  expect(result.processing?.referralByModel).toBe(false);
  expect(result.specialty?.id).toBe('ortopedia');
  expect(result.answer).not.toMatch(/ainda não ficou claro/i);
  const prompt = JSON.parse(JSON.parse(infer.mock.calls[0][0]).messages[1].content);
  expect(prompt.candidateSpecialties).not.toContain('Clínica Médica');
});
it('encaminha linguagem incomum ao modelo mesmo sem correspondência no vocabulário', async () => {
  infer.mockReturnValueOnce(
    model([{ topic: 'location', text: 'Onde você percebe essa sensação?' }]),
  );
  const result = await send('Parece que mil formiguinhas passeiam por mim');
  expect(infer).toHaveBeenCalledOnce();
  expect(result.processing?.inference).toBe('completed');
  expect(result.specialty).toBeNull();
});
it('alerta direto e pesquisa de plano dispensam a interpretação de sintomas', async () => {
  const emergency = await send('Não consigo respirar');
  expect(emergency.mode).toBe('safety');
  expect(emergency.processing?.inference).toBe('skipped');
  const catalog = await send('Quais clínicas de oftalmologia aceitam Unimed?');
  expect(catalog.mode).toBe('catalog');
  expect(catalog.processing?.inference).toBe('skipped');
  expect(infer).not.toHaveBeenCalled();
  expect(rag).not.toHaveBeenCalled();
});

const neckPain = 'Estou com dor no pescoço';
const spots =
  'comecei a sentir dor no pescoço, estou tendo sintomas de manchas vermelhas no pescoço, varias bolinhas na regiao da pele, e inchaço';
const timing = 'faz 2 semanas que começou. alem desses desconfortos nao senti nenhum';

it('reavalia cada turno, verifica o inchaço uma vez e conclui sem insistir no gatilho', async () => {
  infer.mockReturnValueOnce(model([]));
  const pain = await send(neckPain);
  expect(pain.context?.care?.questions).toEqual(['onset_duration', 'associated_symptoms']);
  const clarification = await send(spots, pain.context);
  expect(clarification.questions).toHaveLength(1);
  expect(clarification.questions[0]).toMatch(/respirar ou engolir/);
  expect(clarification.answer).toContain('Dermatologia');
  expect(clarification.processing?.inference).toBe('skipped');
  expect(rag).not.toHaveBeenCalled();
  infer.mockReturnValueOnce(
    model([{ topic: 'trigger', text: 'O que desencadeou a dor?' }], 'Clínica Médica'),
  );
  const result = await send(timing, clarification.context);
  expect(result.specialty?.id).toBe('dermatologia');
  expect(result.answer).toMatch(/manchas.*bolinhas.*inchaço/);
  expect(result.answer).not.toMatch(/coceira|esforço|clínica médica/i);
  expect(result.questions).toEqual([]);
  expect(result.processing?.referralByModel).toBe(false);
  expect(result.clinics.length).toBeGreaterThan(0);
  expect(result.clinics.every((c) => c.specialties.includes('dermatologia'))).toBe(true);
  expect(rag).toHaveBeenCalledOnce();
  const prompt = JSON.parse(JSON.parse(infer.mock.calls[1][0]).messages[1].content);
  expect(prompt.candidateSpecialties).toEqual(['Dermatologia']);
  const last = await send('não sei explicar', result.context);
  expect(last.clinics).toEqual([]);
  expect(last.answer).toContain('Dermatologia');
  expect(last.processing?.answerSource).toBe('memory');
  expect(rag).toHaveBeenCalledOnce();
  expect(infer).toHaveBeenCalledTimes(2);
  expect(last.context?.episode?.specialtyId).toBe('dermatologia');
  expect(last.questions).toEqual([]);
});

it('conserva sinais cutâneos fortes mesmo no limite de uma entrevista antiga incompleta', async () => {
  infer.mockReturnValueOnce(model([], 'Dermatologia'));
  const res = await app.inject({
    method: 'POST',
    url: '/api/chat',
    payload: {
      message: 'não sei explicar',
      history: [neckPain, spots],
      context: {
        specialtyId: null,
        clinicIds: [],
        city: '',
        insurance: '',
        care: {
          questions: ['trigger'],
          askedTopics: ['onset_duration', 'associated_symptoms', 'trigger'],
          round: 3,
        },
      },
    },
  });
  expect(res.statusCode, res.body).toBe(200);
  expect(res.json()).toMatchObject({
    specialty: { id: 'dermatologia' },
    questions: [],
    processing: { referralByModel: true },
  });
});
it.each([
  ['Bolinhas vermelhas no meu braço', 'dermatologia'],
  ['Tenho queda de cabelo há um mês, sem outros sintomas', 'dermatologia'],
  ['Dor de ouvido desde ontem sem febre', 'otorrinolaringologia'],
  ['Olho vermelho e ardendo há dois dias sem outros sintomas', 'oftalmologia'],
  ['Sinto ardência para urinar há 3 dias, sem febre', 'urologia'],
  ['Meu joelho dói desde ontem após correr, sem outros sintomas', 'ortopedia'],
  ['Tenho azia e refluxo há duas semanas, sem outros sintomas', 'gastroenterologia'],
  ['Sinto palpitações recorrentes, sem outros sintomas', 'cardiologia'],
  [
    'Dor no pescoço após treino ontem, piora ao virar, sem manchas vermelhas ou bolinhas na pele',
    'ortopedia',
  ],
])('prefere uma área sustentada mesmo diante de um retorno genérico em %s', async (message, id) => {
  infer.mockReturnValueOnce(model([], 'Clínica Médica'));
  const result = await send(message);
  expect(
    result.specialty?.id,
    JSON.stringify([result.status, result.questions, result.answer]),
  ).toBe(id);
  expect(result.clinics.every((c) => c.specialties.includes(id))).toBe(true);
  if (message.startsWith('Meu joelho dói'))
    expect(result.answer).toMatch(/Ortopedia.*dor no joelho/);
});
it('preserva a indicação e o filtro quando não há unidade compatível', async () => {
  infer.mockReturnValueOnce(model([], 'Clínica Médica'));
  const res = await app.inject({
    method: 'POST',
    url: '/api/chat',
    payload: {
      message: 'Manchas vermelhas na pele do braço há 2 dias, sem outros sintomas',
      city: 'Cidade inexistente',
    },
  });
  expect(res.json()).toMatchObject({
    status: 'no_matching_clinics',
    specialty: { id: 'dermatologia' },
    clinics: [],
    context: { city: 'Cidade inexistente' },
  });
  expect(rag).not.toHaveBeenCalled();
});
it('usa clínico geral numa queixa realmente inespecífica e mantém o nome oficial na busca direta', async () => {
  infer.mockReturnValueOnce(model([], 'Clínica Médica'));
  const result = await send('Estou com mal-estar e cansaço há 3 dias, sem outros sintomas');
  expect(result.specialty).toMatchObject({ id: 'clinica-medica', name: 'Clínico geral' });
  expect(result.answer).toContain('clínico geral');
  const catalog = await send('Quais clínicas de Clínica Médica aceitam Unimed?');
  expect(catalog.specialty?.name).toBe('Clínica Médica');
});
it.each([
  ['Sim', 'emergency'],
  ['Estou com dificuldade para engolir', 'emergency'],
  ['A língua inchou', 'emergency'],
  ['As manchas estão se espalhando rapidamente', 'prompt'],
  ['Também estou com febre', 'prompt'],
])('prioriza alerta ao receber %s depois das lesões e do inchaço', async (answer, urgency) => {
  const check = await send(spots);
  const response = await send(answer, check.context);
  expect(response).toMatchObject({ mode: 'safety', urgency, clinics: [], specialty: null });
  expect(infer).not.toHaveBeenCalled();
  expect(rag).not.toHaveBeenCalled();
});
it('reconhece a negativa explícita sobre respiração e deglutição', async () => {
  infer.mockReturnValueOnce(model([], 'Dermatologia'));
  const result = await send(spots + '. Não tenho dificuldade para respirar ou engolir.');
  expect(result.specialty?.id).toBe('dermatologia');
});
it('uma verificação específica de pele resolve a entrevista com uma negativa curta', async () => {
  const check = await send('Tenho coceira na pele desde ontem, com manchas vermelhas.');
  expect(check.answer).toContain('Dermatologia');
  expect(check.questions).toHaveLength(1);
  expect(check.questions[0]).toMatch(/febre/);
  const alert = await send('Sim, estão aumentando', check.context);
  expect(alert).toMatchObject({ mode: 'safety', urgency: 'prompt', clinics: [] });
  infer.mockReturnValueOnce(model([], 'Clínica Médica'));
  const result = await send('Não', check.context);
  expect(result.specialty?.id).toBe('dermatologia');
  expect(result.questions).toHaveLength(0);
});
it('mantém a fala do modelo quando usa apenas os sinais de pele do relato', async () => {
  const reply = 'Dermatologia pode avaliar as manchas e as bolinhas na pele e o inchaço.';
  infer.mockReturnValueOnce(
    json({
      done: true,
      done_reason: 'stop',
      message: {
        role: 'assistant',
        content: JSON.stringify({
          urgency: 'routine',
          specialty: { name: 'Dermatologia' },
          reply,
        }),
      },
    }),
  );
  const result = await send(spots + '. ' + timing);
  expect(result.answer).toBe(reply);
  expect(result.processing).toMatchObject({ answerSource: 'model', referralByModel: true });
});
