import assert from 'node:assert/strict';
import { buildApp } from '../server/app.js';
import { readConfig } from '../server/config.js';
import { connectDatabase } from '../server/db/database.js';
import { migrate } from '../server/db/migrations.js';
import { loadPublicCatalog } from '../server/services/public-catalog.js';
import { chatResponseSchema, type ChatContext } from '../shared/contracts.js';

// Use an isolated catalog and synthetic messages. Never connect to the user's
// database or to a paid provider, even if a project .env is present.
const config = readConfig({
  NODE_ENV: 'test',
  DATA_DIR: 'memory://',
  AI_PROVIDER: process.argv.includes('--ollama') ? 'ollama' : 'demo',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL,
  OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL,
  OLLAMA_TIMEOUT_MS: process.env.OLLAMA_TIMEOUT_MS,
  CHAT_RATE_LIMIT: '120',
});
const db = await connectDatabase(config);
try {
  await migrate(db);
  await loadPublicCatalog(db);
  const app = await buildApp(config, db);
  try {
    function conversation() {
      let context: ChatContext | null = null;
      const history: string[] = [];
      return async (message: string) => {
        const response = await app.inject({
          method: 'POST',
          url: '/api/chat',
          payload: { message, history: history.slice(-12), context: context ?? undefined },
        });
        assert.equal(response.statusCode, 200);
        const reply = chatResponseSchema.parse(response.json());
        assert.notEqual(reply.status, 'llm_unavailable', reply.answer);
        assert.notEqual(reply.mode, 'fallback', reply.answer);
        context = reply.context;
        history.push(message);
        console.log('\nVocê   ' + message);
        console.log('MedFinder   ' + reply.answer);
        if (config.AI_PROVIDER === 'ollama') {
          console.log(
            '  •',
            reply.processing?.model ?? 'local',
            reply.processing?.inference,
            reply.processing?.elapsedMs,
            'ms · texto',
            reply.processing?.answerSource,
            '· RAG',
            reply.ragStatus,
          );
        }
        for (const question of reply.questions) console.log('  • ' + question);
        if (reply.specialty) console.log('  • ' + reply.specialty.name);
        if (reply.status === 'needs_information') {
          assert.equal(reply.specialty, null);
          assert.equal(reply.clinics.length, 0);
        }
        return reply;
      };
    }

    console.log('MedFinder · ' + config.AI_PROVIDER);
    if (process.argv.includes('--specialties')) {
      const skin = conversation();
      const pain = await skin('Estou com dor no pescoço');
      assert.equal(pain.status, 'needs_information');
      const changes =
        'Comecei a sentir dor no pescoço, estou tendo sintomas de manchas vermelhas no pescoço, várias bolinhas na região da pele e inchaço.';
      const check = await skin(changes);
      assert.match(check.answer, /Dermatologia/);
      assert.equal(check.questions.length, 1);
      assert.match(check.questions[0], /respirar ou engolir/);
      assert.equal(check.processing?.inference, 'skipped');
      const referral = await skin(
        'Faz 2 semanas que começou. Além desses desconfortos não senti nenhum',
      );
      assert.equal(referral.specialty?.id, 'dermatologia');
      assert.equal(referral.questions.length, 0);
      assert.ok(referral.clinics.length > 0);
      assert.ok(referral.clinics.every((c) => c.specialties.includes('dermatologia')));
      if (config.AI_PROVIDER === 'ollama')
        assert.equal(referral.processing?.inference, 'completed');
      const followUp = await skin('não sei explicar');
      assert.match(followUp.answer, /Dermatologia/);
      assert.equal(followUp.clinics.length, 0);
      assert.equal(followUp.ragStatus, 'skipped');

      const warning = conversation();
      await warning(changes);
      const emergency = await warning('Sim, estou com dificuldade para engolir');
      assert.equal(emergency.urgency, 'emergency');
      assert.equal(emergency.clinics.length, 0);
      assert.equal(emergency.processing?.inference, 'skipped');

      for (const [message, specialty] of [
        ['Meu joelho dói desde ontem após correr, sem outros sintomas.', 'ortopedia'],
        ['Estou com o olho vermelho e ardendo há dois dias sem outros sintomas.', 'oftalmologia'],
        ['Sinto ardência para urinar há três dias, sem febre.', 'urologia'],
        ['Tenho azia e refluxo há duas semanas, sem outros sintomas.', 'gastroenterologia'],
        ['Estou com mal-estar e cansaço há três dias, sem outros sintomas.', 'clinica-medica'],
      ]) {
        const response = await conversation()(message);
        assert.equal(response.specialty?.id, specialty);
        if (specialty === 'clinica-medica') assert.equal(response.specialty?.name, 'Clínico geral');
        assert.ok(response.clinics.every((c) => c.specialties.includes(specialty)));
      }
    } else {
      if (config.AI_PROVIDER === 'ollama') {
        const family = conversation();
        const emergency = await family(
          'Minha mãe está com dificuldade de ver, visão turva, fica tonta',
        );
        assert.equal(emergency.urgency, 'emergency');
        assert.equal(emergency.processing?.inference, 'skipped');
        assert.match(emergency.answer, /192/);
        const ageRequest = await family('Meu filho está com sintomas suspeitos');
        assert.equal(ageRequest.processing?.inference, 'completed');
        assert.deepEqual(ageRequest.context?.care?.questions, ['age_group']);
        const detail = await family('12 anos');
        assert.deepEqual(detail.context?.care?.questions, ['main_symptom']);
        const location = await family('cabeça');
        assert.match(location.questions.join(' '), /cabeça/i);
        assert.doesNotMatch(location.answer, /dor/i);
        const unclear = await family('sim');
        assert.equal(unclear.status, 'needs_information');
        const ageReply = await family('quanto anos tem o meu filho?');
        assert.match(ageReply.answer, /12 anos/);
        assert.equal(ageReply.processing?.answerSource, 'memory');
        for (const text of ['pra que o medfinder serve?', 'medfinder']) {
          const answer = await family(text);
          assert.equal(answer.processing?.inference, 'completed');
          assert.deepEqual(answer.context?.episode, unclear.context?.episode);
          assert.equal(answer.specialty, null);
          assert.equal(answer.clinics.length, 0);
        }
        const referral = await family('Ele está com coriza desde ontem, sem outros sintomas.');
        assert.equal(referral.specialty?.id, 'pediatria');
        assert.ok(referral.clinics.length);
        for (const text of ['quanto anos tem o meu filho?', 'Por que Pediatria?']) {
          const answer = await family(text);
          assert.match(answer.answer, /12 anos/);
          assert.equal(answer.processing?.inference, 'skipped');
          assert.equal(answer.clinics.length, 0);
        }
        const headache = conversation();
        const start = await headache('Ola, meu filho ta com dor de cabeça');
        assert.equal(start.processing?.inference, 'completed');
        assert.equal(start.processing?.model, config.OLLAMA_MODEL);
        assert.equal(start.ragStatus, 'skipped');
        assert.deepEqual(start.context?.care?.questions, ['age_group']);
        const next = await headache('Ele tem 8');
        assert.equal(next.processing?.inference, 'completed');
        assert.equal(next.context?.episode?.ageYears, 8);
        assert.equal((await headache('Qual a idade dele?')).processing?.inference, 'skipped');
      }
      const child = conversation();
      const first = await child('Meu filho está com dor dor nas costas');
      assert.deepEqual(first.context?.care?.questions, ['age_group']);
      const age = await child('Ele tem 8');
      assert.equal(age.context?.episode?.ageYears, 8);
      assert.ok(age.context?.care?.questions.includes('associated_symptoms'));
      assert.match((await child('Qual a idade dele?')).answer, /8 anos/);
      const onset = await child('Desde ontem, sem outros sintomas.');
      assert.ok(onset.context?.care?.questions.includes('prior_history'));
      const result = await child('Não caiu e nunca teve isso antes.');
      assert.equal(result.specialty?.id, 'pediatria');
      assert.equal(result.mode, config.AI_PROVIDER);
      const recap = await child('O que eu te falei até agora?');
      assert.match(recap.answer, /nas costas/);
      const alert = await child('Agora ele não consegue urinar.');
      assert.equal(alert.urgency, 'emergency');
      assert.equal(alert.clinics.length, 0);

      const adult = conversation();
      await adult('Meu filho está com dor nas costas');
      await adult('25 anos');
      let complete = await adult('Desde ontem após carregar peso, sem outros sintomas.');
      // The real model may reasonably ask about functional impact or recurrence.
      // The initial answers must not be requested again, and a fourth round is forbidden.
      if (complete.status === 'needs_information') {
        const missing = complete.context?.care?.questions;
        assert.ok(
          missing?.length &&
            missing.every((topic) => ['impact', 'pattern', 'prior_history'].includes(topic)),
        );
        complete = await adult(
          'É a primeira vez. Dor constante que não atrapalha o sono nem as atividades.',
        );
      }
      assert.equal(complete.specialty?.id, 'ortopedia');
      assert.ok(complete.clinics.every((c) => c.specialties.includes('ortopedia')));
      assert.equal(complete.mode, config.AI_PROVIDER);
      assert.equal((await conversation()('Estou com tosse')).status, 'needs_information');
      assert.equal((await conversation()('Estou com coceira')).status, 'needs_information');
    }
    console.log('\nFluxos verificados com sucesso.');
  } finally {
    await app.close();
  }
} finally {
  await db.close();
}
