import { spawnSync } from 'node:child_process';
import { readConfig } from '../server/config.js';

// Explicit, local-only bootstrap. Download only missing models, never install
// system software or send a message to a remote generation API.
async function ensureModels() {
  if (process.env.DATABASE_URL || process.env.NODE_ENV === 'production')
    throw new Error('Use este comando apenas no computador de desenvolvimento.');
  const config = readConfig({ ...process.env, AI_PROVIDER: 'ollama' });
  const base = new URL(config.OLLAMA_BASE_URL).origin;
  const tags = await fetch(base + '/api/tags', {
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  }).catch(() => null);
  if (!tags?.ok)
    throw new Error(
      'A API do Ollama não respondeu em ' +
        base +
        '. Abra o aplicativo e execute npm run diagnostico.',
    );
  const { models } = (await tags.json()) as { models: { name: string }[] };
  for (const name of [config.OLLAMA_MODEL, config.OLLAMA_EMBEDDING_MODEL]) {
    if (models.some((model) => model.name === name || model.name === name + ':latest')) {
      console.log('Modelo instalado • ' + name);
      continue;
    }
    console.log('Baixando ' + name + ' para uso local…');
    const pull = spawnSync('ollama', ['pull', name], {
      stdio: 'inherit',
      env: { ...process.env, OLLAMA_HOST: base },
    });
    if (pull.status !== 0) {
      if (name === config.OLLAMA_MODEL)
        throw new Error(
          'Não consegui baixar ' + name + '. Confira a internet e o comando ollama no terminal.',
        );
      console.warn(
        'Não consegui baixar ' + name + '. Vou continuar sem o índice opcional de clínicas.',
      );
    }
  }
}
ensureModels().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Não foi possível preparar o Ollama.');
  process.exitCode = 1;
});
