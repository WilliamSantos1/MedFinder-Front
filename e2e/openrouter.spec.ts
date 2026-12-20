import { expect, test } from '@playwright/test';

test('OpenRouter pede autorização, preserva a mensagem e identifica a resposta online', async ({
  page,
}) => {
  const complaint = 'Manchas e bolinhas na pele desde ontem.';
  const consents: boolean[] = [];
  const external: string[] = [];
  page.on('request', (request) => {
    if (new URL(request.url()).hostname === 'openrouter.ai') external.push(request.url());
  });
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    await route.fulfill({ json: { ...catalog, mode: 'openrouter', requiresConsent: true } });
  });
  await page.route('**/api/chat', async (route) => {
    const request = route.request();
    const payload = request.postDataJSON();
    expect(request.headers().authorization).toBeUndefined();
    expect(payload.message).toBe(complaint);
    consents.push(payload.consent);
    if (!payload.consent) {
      await route.fulfill({ status: 400, json: { error: 'Autorize o envio ao OpenRouter.' } });
      return;
    }
    await route.fulfill({
      json: {
        id: '1b302199-378d-4f29-b40e-2ca5630d6d38',
        mode: 'openrouter',
        processing: {
          inference: 'completed',
          model: 'openai/gpt-4.1-mini',
          elapsedMs: 920,
          generatedQuestions: 0,
          referralByModel: true,
        },
        answer: 'Dermatologia pode avaliar as manchas na pele.',
        urgency: 'routine',
        specialty: { id: 'dermatologia', name: 'Dermatologia', reason: 'Avaliação da pele.' },
        intent: 'care_navigation',
        context: null,
        status: 'no_matching_clinics',
        ragStatus: 'skipped',
        locationUsed: false,
        feedback: null,
        questions: [],
        clinics: [],
        sources: [],
        notice: 'Não substitui avaliação médica.',
      },
    });
  });

  await page.goto('/');
  await expect(page.getByText('IA online · OpenRouter', { exact: true })).toBeVisible();
  const consent = page.getByRole('checkbox', { name: /Autorizo o envio.*OpenRouter/ });
  const input = page.getByLabel('Descreva o que você está sentindo');
  const send = page.getByRole('button', { name: 'Enviar mensagem' });
  await expect(consent).not.toBeChecked();
  await input.fill(complaint);
  await send.click();
  await expect(page.getByText('Autorize o envio ao OpenRouter.')).toBeVisible();
  await expect(input).toHaveValue(complaint);
  await consent.check();
  await send.click();
  await expect(page.getByText('IA · OPENROUTER', { exact: true })).toBeVisible();
  await expect(page.getByText('Dermatologia pode avaliar as manchas na pele.')).toBeVisible();
  expect(consents).toEqual([false, true]);
  expect(external).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    page.viewportSize()!.width,
  );
});
