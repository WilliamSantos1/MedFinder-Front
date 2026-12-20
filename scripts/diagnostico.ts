import { totalmem, freemem } from 'node:os';
import { readConfig } from '../server/config.js';
import { createOllamaProvider, OllamaError } from '../server/ai/ollama.js';

// No database, patient messages, cloud API keys, model downloads or .env writes.
async function main() {
  const config = readConfig({ ...process.env, AI_PROVIDER: 'ollama' });
  const base = new URL(config.OLLAMA_BASE_URL).origin;
  const local = createOllamaProvider(config);
  const memory = (bytes: number) => (bytes / 1024 ** 3).toFixed(1);
  console.log('MedFinder · verificação local do Ollama');
  console.log('Node ' + process.version + ' · ' + process.platform + ' · ' + process.arch);
  console.log('RAM livre ' + memory(freemem()) + ' GiB de ' + memory(totalmem()) + ' GiB');
  console.log(
    'Endereço ' + base + ' · limite por geração ' + config.OLLAMA_TIMEOUT_MS / 1000 + ' s',
  );
  if (process.env.AI_PROVIDER && process.env.AI_PROVIDER !== 'ollama') {
    console.warn(
      'ATENÇÃO · O projeto usa outro provedor. Confira AI_PROVIDER no terminal e no .env. Este teste usa exclusivamente o Ollama local.',
    );
    process.exitCode = 1;
  }
  const version = await fetch(base + '/api/version', {
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  })
    .then(async (r) => (r.ok ? ((await r.json()) as { version?: unknown }).version : null))
    .catch(() => null);
  console.log(
    typeof version === 'string' && /^[0-9.\w+-]{1,60}$/.test(version)
      ? 'OK · API do Ollama ' + version
      : 'AVISO · Não consegui confirmar a versão local. Vou testar o modelo.',
  );
  async function probe(name: string, required: boolean, run: () => Promise<unknown>) {
    const start = performance.now();
    try {
      await run();
      console.log('OK · ' + name + ' · ' + ((performance.now() - start) / 1000).toFixed(2) + ' s');
      return true;
    } catch (error) {
      const reason =
        error instanceof OllamaError
          ? '[' + error.code + '] ' + error.message
          : required
            ? 'Confira o modelo em OLLAMA_MODEL.'
            : 'Confira o modelo e as dimensões de embeddings.';
      console.error((required ? 'FALHA' : 'AVISO') + ' · ' + name + ' · ' + reason);
      if (required) process.exitCode = 1;
      return false;
    }
  }
  const model = await probe('Modelo de conversa ' + config.OLLAMA_MODEL, true, () =>
    local.checkAvailability!(),
  );
  if (model) {
    await probe('Geração e validação de JSON com relato fictício', true, () =>
      local.generate({
        message: 'Meu filho está com tosse',
        history: [],
        requiredTopics: ['age_group'],
        patient: { ageYears: null, adultReported: false, relationship: 'filho', needsAge: true },
      }),
    );
  }
  const rag = await probe('Busca de documentos · ' + config.OLLAMA_EMBEDDING_MODEL, false, () =>
    local.embed(['Teste do índice de clínicas.']),
  );
  if (!rag)
    console.log(
      'A busca de documentos é opcional. Ela não impede a conversa nem a consulta ao catálogo.',
    );
  if (!process.exitCode)
    console.log(
      'A geração local funcionou. Se o site ainda falhar, confira o código sob a resposta e reinicie o servidor nesta pasta.',
    );
}

main().catch(() => {
  console.error(
    'Falha ao ler a configuração. Confira a versão do Node e as variáveis de ambiente, especialmente OLLAMA_BASE_URL, OLLAMA_MODEL e OLLAMA_TIMEOUT_MS.',
  );
  process.exitCode = 1;
});
