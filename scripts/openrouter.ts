import { readFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import concurrently from 'concurrently';
import { readConfig } from '../server/config.js';
import { createOpenRouterProvider } from '../server/ai/openrouter.js';
import { ProviderError } from '../server/ai/provider.js';
import { connectDatabase } from '../server/db/database.js';
import { migrate } from '../server/db/migrations.js';
import { loadPublicCatalog } from '../server/services/public-catalog.js';
import { setupConnected } from '../server/services/setup.js';

async function readSecret() {
  if (!process.stdin.isTTY) return '';
  process.stdout.write('Cole a chave do OpenRouter e pressione Enter. A digitação ficará oculta. ');
  // Render no input, including pastes. Do not put the secret on the command
  // line, in shell history or in a generated environment file.
  const muted = new Writable({
    write(_chunk, _encoding, next) {
      next();
    },
  });
  const input = createInterface({
    input: process.stdin,
    output: muted,
    terminal: true,
    historySize: 0,
  });
  const abort = new AbortController();
  input.once('SIGINT', () => abort.abort());
  try {
    return (await input.question('', { signal: abort.signal })).trim();
  } finally {
    input.close();
    process.stdout.write('\n');
  }
}

async function main() {
  const check = process.argv.includes('--check');
  const index = process.argv.includes('--rag');
  const local: Record<string, string | undefined> = await readFile('.env.openrouter', 'utf8')
    .then(parseEnv)
    .catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return {};
      throw error;
    });
  const key =
    process.env.OPENROUTER_API_KEY?.trim() ||
    local.OPENROUTER_API_KEY?.trim() ||
    (await readSecret());
  if (!key) {
    console.error(
      'Falta a chave. Execute em um terminal ou configure OPENROUTER_API_KEY no servidor.',
    );
    process.exitCode = 1;
    return;
  }

  // Local launcher. Keep the Ollama database and the project's .env untouched.
  const env = {
    NODE_ENV: 'development',
    AI_PROVIDER: 'openrouter',
    OPENROUTER_API_KEY: key,
    OPENROUTER_MODEL:
      process.env.OPENROUTER_MODEL || local.OPENROUTER_MODEL || 'openai/gpt-4.1-mini',
    OPENROUTER_EMBEDDING_MODEL:
      process.env.OPENROUTER_EMBEDDING_MODEL ||
      local.OPENROUTER_EMBEDDING_MODEL ||
      'openai/text-embedding-3-small',
    HOST: '127.0.0.1',
    PORT: '3001',
    WEB_ORIGIN: 'http://localhost:5173',
    DATA_DIR: './.data/openrouter',
    DATABASE_URL: '',
    ALLOW_DEMO_DATA: 'false',
    AUTO_SEED: 'false',
  };
  const config = readConfig(env);
  const provider = createOpenRouterProvider(config);
  console.log('MedFinder · OpenRouter · ' + provider.modelName);
  if (check || !index) await provider.checkAvailability?.();
  if (check) {
    console.log(
      'A API aceitou a chave. A autenticação não comprova saldo ou permissão para um modelo.',
    );
    if (process.argv.includes('--gerar')) {
      console.log('Teste sintético de geração e vetores. Pode consumir créditos.');
      await provider.generate({
        message: 'Teste técnico. Ainda não descrevi minha queixa.',
        history: [],
      });
      console.log('Resposta estruturada validada.');
      await provider.embed(['Teste técnico de catálogo.']);
      console.log('Vetor validado.');
    }
    return;
  }

  const db = await connectDatabase(config);
  try {
    await migrate(db);
    if (index) {
      console.log(
        'Indexando documentos públicos das clínicas pelo OpenRouter. Pode consumir créditos.',
      );
      const result = await setupConnected(db, config, provider);
      if (!result.ragAvailable)
        console.warn('Não foi possível concluir a indexação. O catálogo continua disponível.');
      else console.log('Documentos novos ou atualizados · ' + result.indexed);
    } else {
      await loadPublicCatalog(db);
      console.log('Para preparar o índice de documentos, use npm run openrouter -- --rag.');
    }
  } finally {
    await db.close();
  }
  console.log(
    'O chat online pode consumir créditos. Abra http://localhost:5173 quando o serviço iniciar.',
  );
  const { result } = concurrently(
    [
      { name: 'api', command: 'node --import tsx server/index.ts', env },
      {
        name: 'web',
        command: 'npm run dev:web',
        env: { OPENROUTER_API_KEY: '', OPENAI_API_KEY: '' },
      },
    ],
    { killOthersOn: ['failure', 'success'] },
  );
  await result;
}

main().catch((error: unknown) => {
  console.error(
    error instanceof ProviderError
      ? error.message
      : 'Não foi possível iniciar o OpenRouter. Confira a configuração e se as portas 3001 e 5173 estão livres.',
  );
  process.exitCode = 1;
});
