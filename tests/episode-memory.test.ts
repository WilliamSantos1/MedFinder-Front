import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { demoProvider } from '../server/ai/demo.js';
import { careInput } from '../server/ai/prompt.js';
import type { AIProvider } from '../server/ai/provider.js';
import { buildApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { connectDatabase, type Database } from '../server/db/database.js';
import { migrate } from '../server/db/migrations.js';
import { loadPublicCatalog } from '../server/services/public-catalog.js';
import { chatResponseSchema, type ChatContext } from '../shared/contracts.js';

const config = readConfig({ NODE_ENV: 'test', DATA_DIR: 'memory://', CHAT_RATE_LIMIT: '120' });
let db: Database;
let demo: Awaited<ReturnType<typeof buildApp>>;
let semantic: typeof demo;
const generate = vi.fn<AIProvider['generate']>();
const child = 'meu filho esta com dor dor nas costas';

beforeAll(async () => {
  db = await connectDatabase(config);
  await migrate(db);
  await loadPublicCatalog(db);
  demo = await buildApp(config, db, demoProvider);
  semantic = await buildApp(config, db, { ...demoProvider, mode: 'ollama', generate });
});
beforeEach(() => {
  // Deliberately premature choice: the model cannot bypass missing information.
  generate.mockReset().mockResolvedValue({
    urgency: 'routine',
    specialty: { name: 'Ortopedia e Traumatologia' },
    questions: [],
  });
});
afterAll(async () => {
  await demo.close();
  await semantic.close();
  await db.close();
});

function session(app = demo, window = 12) {
  const messages: string[] = [];
  let context: ChatContext | null = null;
  return async (message: string) => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/chat',
      payload: {
        message,
        history: window ? messages.slice(-window) : [],
        context: context ?? undefined,
      },
    });
    expect(res.statusCode, res.body).toBe(200);
    const reply = chatResponseSchema.parse(res.json());
    context = reply.context;
    messages.push(message);
    return reply;
  };
}

describe('Entrevista adaptativa no mesmo atendimento', () => {
  it.each(['demo', 'ollama'])('idade, sinais e histórico antes da sugestão em %s', async (mode) => {
    const ask = session(mode === 'demo' ? demo : semantic);
    const first = await ask(child);
    expect(first).toMatchObject({ specialty: null, clinics: [], status: 'needs_information' });
    expect(first.context?.care?.questions).toEqual(['age_group']);
    const second = await ask('Ele tem 8');
    expect(second.answer).toContain('8 anos');
    expect(second.context?.care?.questions).toEqual(['onset_duration', 'associated_symptoms']);
    expect(second.specialty).toBeNull();
    const third = await ask('Desde ontem, sem outros sintomas');
    expect(third.context?.care?.questions).toEqual(['trigger', 'prior_history']);
    expect(third.questions.join(' ')).toMatch(/já aconteceu antes/);
    expect(third.clinics).toEqual([]);
    const last = await ask('Ele não caiu e nunca teve isso antes.');
    expect(last.specialty?.id).toBe('pediatria');
    expect(last.questions).toEqual([]);
    expect(last.clinics.length).toBeGreaterThan(0);
    expect(last.clinics.every((clinic) => clinic.specialties.includes('pediatria'))).toBe(true);
    if (mode === 'ollama') {
      const body = JSON.parse(careInput(generate.mock.calls.at(-1)![0]));
      expect(body.previousUserMessages[0]).toBe(child);
      expect(body.reportedPatient.ageYears).toBe(8);
      expect(body.answeredInterview[0]).toEqual({ topics: ['age_group'], answer: 'Ele tem 8' });
      expect(body.previousAssistantQuestions.join(' ')).toMatch(/já aconteceu antes/);
    }
  });

  it('não confunde meses de idade com duração nem perde a idade após o turno seguinte', async () => {
    const ask = session(demo, 0);
    await ask(child);
    const afterAge = await ask('8 meses');
    expect(afterAge.context?.care?.questions).toContain('onset_duration');
    const onset = await ask('ontem');
    expect(onset.context?.care?.questions).toContain('associated_symptoms');
    expect(onset.context?.care?.questions).not.toContain('age_group');
    expect((await ask('Qual a idade dele?')).answer).toContain('8 meses');
    expect((await ask('não')).specialty?.id).toBe('pediatria');
  });

  it('não transforma duração, altura nem outro número solto em nova idade', async () => {
    const ask = session();
    await ask(child);
    await ask('vinte e cinco');
    const next = await ask('2 dias, sem outros sintomas');
    expect(next.context?.episode?.ageYears).toBe(25);
    const last = await ask('Ele mede 1,80 m e sentiu a dor após carregar peso');
    expect(last.specialty?.id).toBe('ortopedia');
    expect((await ask('4')).context?.episode?.ageYears).toBe(25);
  });

  it('pergunta altura apenas para uma queixa pertinente de crescimento', async () => {
    const ask = session();
    const result = await ask('Minha filha de 9 anos está com crescimento lento');
    expect(result.context?.care?.questions).toContain('height');
    expect(result.specialty).toBeNull();
    const next = await ask('Ela mede 125 cm, nunca teve problema antes.');
    expect(next.context?.episode?.ageYears).toBe(9);
    expect(next.context?.care?.questions).not.toContain('height');
  });

  it.each([
    'Estou com tosse',
    'Sinto um mal-estar',
    'Estou com enjoo',
    'Tenho um desconforto',
    'Estou com coceira',
    'Estou cansado',
    'Meu filho está passando mal',
    'Minha filha está com dor nas costas. Qual clínica devo procurar?',
  ])('não apresenta clínicas com informação insuficiente em "%s"', async (message) => {
    const result = await session(semantic)(message);
    expect(result).toMatchObject({
      intent: 'care_navigation',
      status: 'needs_information',
      specialty: null,
      clinics: [],
    });
    expect(result.questions.length).toBeGreaterThan(0);
    expect(result.questions.length).toBeLessThanOrEqual(2);
  });

  it('não repete perguntas quando o relato já traz as respostas', async () => {
    const ask = session(semantic);
    generate.mockResolvedValue({
      urgency: 'routine',
      specialty: { name: 'Ortopedia e Traumatologia' },
      questions: ['age_group', 'trigger'],
    });
    const response = await ask(
      'Meu filho de 25 anos sente dor nas costas desde ontem após carregar peso, sem outros sintomas.',
    );
    expect(response.specialty?.id).toBe('ortopedia');
    expect(response.questions).toEqual([]);
  });

  it('interrompe as perguntas se não souberem a idade e permite uma resposta posterior', async () => {
    const ask = session();
    await ask(child);
    await ask('não sei');
    await ask('não sei');
    const stop = await ask('não sei');
    expect(stop).toMatchObject({ specialty: null, questions: [], clinics: [] });
    expect((await ask('Ele tem 21 anos')).context?.episode?.ageYears).toBe(21);
  });
});

describe('Continuidade, correções e isolamento de pacientes', () => {
  it('um resumo, um agradecimento e uma consulta ao catálogo não respondem à entrevista', async () => {
    const ask = session(semantic, 1);
    await ask(child);
    const second = await ask('8');
    const catalog = await ask('Quais clínicas de oftalmologia aceitam Unimed?');
    expect(catalog.intent).toBe('clinic_search');
    expect(catalog.context?.care).toEqual(second.context?.care);
    const recap = await ask('O que eu te falei até agora?');
    expect(recap.answer).toContain('nas costas');
    expect(recap.answer).toContain('8 anos');
    expect(recap.answer).not.toContain('Unimed');
    expect(recap.context?.care).toEqual(second.context?.care);
    expect((await ask('Obrigado')).context?.care).toEqual(second.context?.care);
    const end = await ask('Desde ontem, sem trauma, nunca teve isso antes e sem outros sintomas');
    expect(end.specialty?.id).toBe('pediatria');
    expect(end.context?.insurance).toBe('Unimed');
    const input = generate.mock.calls.at(-1)![0];
    expect(input.history).toEqual([child, '8']);
    expect(input.previousSpecialtyId).toBeNull();
  });

  it('preserva o relato inicial fora das janelas de 6 e 12 mensagens e combina um alerta novo', async () => {
    const ask = session(semantic);
    await ask(child);
    await ask('8');
    await ask('Desde ontem, sem queda, sem outros sintomas, primeira vez');
    for (let turn = 0; turn < 13; turn++) await ask('Ele continua do mesmo jeito.');
    const last = generate.mock.calls.at(-1)![0];
    expect(last.history[0]).toBe(child);
    expect(last.history.length).toBeLessThanOrEqual(10);
    expect(last.patient?.ageYears).toBe(8);
    expect(last.previousSpecialtyId).toBe('pediatria');
    const calls = generate.mock.calls.length;
    const urgent = await ask('Ele não consegue urinar.');
    expect(urgent).toMatchObject({
      mode: 'safety',
      urgency: 'emergency',
      clinics: [],
      questions: [],
    });
    expect(generate).toHaveBeenCalledTimes(calls);
  });

  it('aceita uma correção, separa irmãos e não compartilha informações com outra aba', async () => {
    const ask = session();
    await ask(child);
    await ask('8 anos');
    const changed = await ask(
      'Corrigindo, ele tem 28 anos. Começou ontem após exercício, sem outros sintomas.',
    );
    expect(changed.context?.episode?.ageYears).toBe(28);
    expect(changed.specialty?.id).not.toBe('pediatria');
    const sibling = await ask('Meu outro filho está com mal-estar');
    expect(sibling.context?.care?.questions).toEqual(['age_group']);
    expect(sibling.context?.episode?.messages).toEqual(['Meu outro filho está com mal-estar']);
    expect((await session()('Qual a idade dele?')).answer).not.toContain('28');
  });

  it('não usa a idade do responsável e não interpreta a negação de febre como um alerta', async () => {
    const ask = session();
    await ask(child);
    const second = await ask('Eu tenho 35 anos');
    expect(second.context?.episode?.ageYears).toBeNull();
    await ask('Ele tem 7');
    const reply = await ask('Ele não tem febre. A dor começou ontem e não houve queda.');
    expect(reply.mode).not.toBe('safety');
    expect(reply.context?.episode?.ageYears).toBe(7);
  });

  it('resumo e histórico do modelo omitem telefone, CPF e e-mail reconhecíveis', async () => {
    const ask = session(semantic);
    await ask(
      'Meu filho está com dor nas costas. teste@example.org 123.456.789-00 (85) 98888-8888',
    );
    const reply = await ask('8 anos');
    const recap = await ask('Pode resumir a conversa?');
    for (const value of [
      JSON.stringify(reply.context),
      recap.answer,
      careInput(generate.mock.calls.at(-1)![0]),
    ])
      expect(value).not.toMatch(/teste@example|123\.456|98888/);
  });
});

describe('Respostas curtas e limites de segurança', () => {
  it('uma altura em metros não é uma idade', async () => {
    const ask = session();
    await ask(child);
    const stillMissing = await ask('1,80 m');
    expect(stillMissing.context?.episode?.ageYears).toBeNull();
    expect(stillMissing.context?.care?.questions).toEqual(['age_group']);
  });

  it('combina dor, localização e sinal de alerta em três mensagens', async () => {
    const ask = session();
    await ask('Estou com dor');
    await ask('nas costas');
    expect(await ask('Tenho fraqueza nas duas pernas')).toMatchObject({
      urgency: 'emergency',
      mode: 'safety',
      specialty: null,
      questions: [],
      clinics: [],
    });
  });

  it('não perde a pergunta sobre medicamento no meio da entrevista', async () => {
    const ask = session();
    const start = await ask('Estou com dor nas costas');
    expect((await ask('Posso tomar ibuprofeno?')).mode).toBe('safety');
    const limit = await ask('E se eu tomar metade?');
    expect(limit.mode).toBe('safety');
    expect(limit.context?.care).toEqual(start.context?.care);
    const end = await ask('Desde ontem após exercício, sem outros sintomas');
    expect(end.specialty?.id).toBe('ortopedia');
  });

  it('mantém a indicação clínica ao consultar outra especialidade no catálogo', async () => {
    const ask = session();
    await ask('Minha filha de 8 anos está com coriza desde ontem');
    const directory = await ask('Quais clínicas de oftalmologia?');
    expect(directory.specialty?.id).toBe('oftalmologia');
    expect((await ask('Tem certeza?')).specialty?.id).toBe('pediatria');
  });

  it('não reinicia a entrevista nem recomenda uma área sem o provedor', async () => {
    const ask = session(semantic);
    generate.mockRejectedValue(new Error('offline'));
    await ask(child);
    await ask('Ele tem 8');
    const result = await ask('Desde ontem, após exercício e sem outros sintomas.');
    expect(result).toMatchObject({ status: 'llm_unavailable', specialty: null, clinics: [] });
    expect(result.context?.episode?.ageYears).toBe(8);
    expect(result.questions).toEqual([]);
  });
});
