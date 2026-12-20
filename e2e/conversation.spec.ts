import { expect, test, type Page } from '@playwright/test';
import type { ChatResponse } from '../shared/contracts';

async function ask(page: Page, text: string): Promise<ChatResponse> {
  const pending = page.waitForResponse((r) => r.url().endsWith('/api/chat'));
  await page.getByLabel('Descreva o que você está sentindo').fill(text);
  await page.getByRole('button', { name: 'Enviar mensagem' }).click();
  const response = await pending;
  expect(response.status()).toBe(200);
  const result = await response.json();
  await expect(page.locator('.assistant-message').last().locator('.answer-text')).toHaveText(
    result.answer,
  );
  return result;
}

test('troca de pessoa, relato vago, pergunta de idade e retorno sem cards repetidos', async ({
  page,
}) => {
  await page.goto('/');
  const warning = await ask(page, 'minha mae está com dificuldade de ver, visao turva, fica tonta');
  expect(warning.urgency).toBe('emergency');
  await expect(page.getByRole('link', { name: 'Ligar para o SAMU 192' })).toBeVisible();
  const first = await ask(page, 'meu filho esta com sintomas suspeitos');
  expect(first.context?.care?.questions).toEqual(['age_group']);
  const age = await ask(page, '12 anos');
  expect(age.context?.care?.questions).toEqual(['main_symptom']);
  const head = await ask(page, 'cabeça');
  expect(head.questions.join(' ')).toContain('cabeça');
  const yes = await ask(page, 'sim');
  expect(yes).toMatchObject({ specialty: null, clinics: [] });
  for (const text of ['quanto anos tem o meu filho?', 'pra que o medfinder serve?', 'medfinder']) {
    const turn = await ask(page, text);
    expect(turn.context?.episode).toEqual(yes.context?.episode);
    expect(turn.clinics).toHaveLength(0);
    await expect(page.locator('.assistant-message').last().locator('.clinic-card')).toHaveCount(0);
    if (text.startsWith('quanto')) expect(turn.answer).toContain('12 anos');
    if (text.startsWith('pra')) expect(turn.answer).toMatch(/especialidade.*clínica/);
  }
  const full = await ask(page, 'Ele está com coriza desde ontem.');
  expect(full.specialty?.id).toBe('pediatria');
  const memory = await ask(page, 'quantos anos tem meu filho?');
  expect(memory.answer).toMatch(/12 anos/);
  expect(memory.clinics).toEqual([]);
  const during = await ask(page, 'Qual a idade da minha filha?');
  expect(during.answer).not.toContain('12 anos');
  const resume = await ask(page, 'qual a idade dele?');
  expect(resume.answer).toContain('12 anos');
});

test('aviso específico de falha mantém a mensagem pronta para uma nova tentativa', async ({
  page,
}) => {
  const text = 'Meu filho tem tosse';
  await page.route('**/api/chat', async (route) => {
    const original = await route.fetch();
    const data = await original.json();
    await route.fulfill({
      json: {
        ...data,
        mode: 'fallback',
        status: 'llm_unavailable',
        answer: 'O Ollama não conseguiu reservar memória para o modelo.',
        questions: [],
        specialty: null,
        clinics: [],
        processing: {
          inference: 'failed',
          model: 'qwen3:1.7b',
          errorCode: 'memory',
          generatedQuestions: 0,
          referralByModel: false,
          elapsedMs: 120,
          answerSource: 'system',
        },
      },
    });
  });
  await page.goto('/');
  await ask(page, text);
  await expect(page.getByLabel('Descreva o que você está sentindo')).toHaveValue(text);
  const details = page.locator('.assistant-message').last().locator('.processing-details');
  await details.locator('summary').click();
  await expect(details).toContainText('memory');
});

test('o encaminhamento se atualiza quando aparecem sinais de pele no pescoço', async ({ page }) => {
  await page.goto('/');
  await ask(page, 'Estou com dor no pescoço');
  const check = await ask(
    page,
    'Estou com manchas vermelhas no pescoço, várias bolinhas na região da pele e inchaço',
  );
  expect(check.questions).toHaveLength(1);
  expect(check.questions[0]).toMatch(/respirar ou engolir/);
  const result = await ask(
    page,
    'faz 2 semanas que começou. alem desses desconfortos nao senti nenhum',
  );
  expect(result.specialty?.id).toBe('dermatologia');
  expect(result.questions).toEqual([]);
  await expect(
    page.locator('.assistant-message').last().locator('.specialty-suggestions h3'),
  ).toHaveText('Dermatologia');
  expect(result.clinics.length).toBeGreaterThan(0);
  expect(result.clinics.every((c) => c.specialties.includes('dermatologia'))).toBe(true);
});
