import { z } from 'zod';
import { zodResponseFormat } from 'openai/helpers/zod';
import { dialogueFormat, parseInterview } from '../../shared/contracts.js';
import type { Config } from '../config.js';
import { redactIdentifiers } from '../domain/text.js';
import { careInput, careInstructions } from './prompt.js';
import { EMBEDDING_DIMENSIONS, ProviderError, vectorLiteral, type AIProvider } from './provider.js';

const api = 'https://openrouter.ai/api/v1';
const chatResult = z.object({
  choices: z
    .array(
      z.object({
        finish_reason: z.string(),
        message: z.object({ content: z.string().nullable(), refusal: z.string().nullish() }),
      }),
    )
    .min(1),
});
const embeddingResult = z.object({
  data: z.array(
    z.object({
      index: z.number().int().nonnegative(),
      embedding: z.array(z.number().finite()).length(EMBEDDING_DIMENSIONS),
    }),
  ),
});

// Keep bounds enforced by Zod on receipt. Some inference endpoints only
// implement the core subset of strict JSON Schema.
const wireFormat: unknown = JSON.parse(
  JSON.stringify(zodResponseFormat(dialogueFormat, 'medfinder'), (name, value) =>
    ['$schema', 'minLength', 'maxLength', 'maxItems'].includes(name) ? undefined : value,
  ),
);

function failure(status: number): ProviderError {
  switch (status) {
    case 401:
      return new ProviderError(
        'invalid_key',
        'O OpenRouter recusou a chave. Confira OPENROUTER_API_KEY no servidor.',
      );
    case 402:
      return new ProviderError(
        'credits',
        'O OpenRouter informou saldo ou limite de crédito insuficiente. Confira a conta e o limite da chave.',
      );
    case 403:
      return new ProviderError(
        'forbidden',
        'O OpenRouter bloqueou esta solicitação. Confira as permissões da chave e as políticas da conta.',
      );
    case 429:
      return new ProviderError(
        'rate_limit',
        'O OpenRouter atingiu o limite de requisições. Aguarde e tente novamente.',
      );
    case 408:
    case 504:
      return new ProviderError(
        'timeout',
        'O OpenRouter demorou para responder. Tente novamente em instantes.',
      );
    case 400:
    case 404:
    case 422:
      return new ProviderError(
        'incompatible',
        'O OpenRouter não aceitou a solicitação. Confira o modelo e o suporte ao formato exigido.',
      );
    default:
      return new ProviderError(
        'http',
        'O serviço do OpenRouter está indisponível. Tente novamente em instantes.',
      );
  }
}

function invalid() {
  return new ProviderError(
    'invalid_output',
    'O MedFinder não conseguiu validar a resposta do OpenRouter. Tente novamente.',
  );
}

export function createOpenRouterProvider(
  config: Config,
  transport: typeof fetch = fetch,
): AIProvider {
  async function request(path: 'key' | 'chat/completions' | 'embeddings', payload?: object) {
    const signal = AbortSignal.timeout(path === 'chat/completions' ? 35000 : 15000);
    try {
      const response = await transport(api + '/' + path, {
        method: payload ? 'POST' : 'GET',
        redirect: 'error',
        signal,
        headers: {
          Authorization: 'Bearer ' + config.OPENROUTER_API_KEY,
          'Content-Type': 'application/json',
          'X-Title': 'MedFinder',
        },
        body: payload ? JSON.stringify(payload) : undefined,
      });
      if (!response.ok) {
        await response.body?.cancel().catch(() => undefined);
        throw failure(response.status);
      }
      const data: unknown = await response.json();
      // Some upstream errors arrive inside an HTTP 200 envelope.
      if (data && typeof data === 'object' && 'error' in data && data.error) {
        const error = data.error;
        throw failure(typeof error === 'object' && 'code' in error ? Number(error.code) : 502);
      }
      return data;
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (
        signal.aborted ||
        (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
      )
        throw failure(408);
      if (error instanceof SyntaxError) throw invalid();
      throw new ProviderError(
        'offline',
        'Não foi possível conectar ao OpenRouter. Verifique o acesso à internet do servidor.',
      );
    }
  }

  return {
    mode: 'openrouter',
    modelName: config.OPENROUTER_MODEL,
    embeddingDimensions: EMBEDDING_DIMENSIONS,
    embeddingModel: 'openrouter:' + config.OPENROUTER_EMBEDDING_MODEL + ':' + EMBEDDING_DIMENSIONS,
    async checkAvailability() {
      const key = z
        .object({ data: z.object({ label: z.string() }) })
        .safeParse(await request('key'));
      if (!key.success) throw invalid();
    },
    async generate(input) {
      const raw = await request('chat/completions', {
        model: config.OPENROUTER_MODEL,
        messages: [
          { role: 'system', content: careInstructions },
          { role: 'user', content: redactIdentifiers(careInput(input)) },
        ],
        response_format: wireFormat,
        provider: { require_parameters: true, data_collection: 'deny' },
        max_tokens: 480,
        temperature: 0.2,
        stream: false,
      });
      const result = chatResult.safeParse(raw);
      if (!result.success) throw invalid();
      const { finish_reason, message } = result.data.choices[0];
      if (finish_reason === 'length')
        throw new ProviderError(
          'truncated',
          'O OpenRouter devolveu uma resposta incompleta. Tente novamente.',
        );
      if (
        finish_reason !== 'stop' ||
        message.refusal ||
        !message.content ||
        message.content.includes(config.OPENROUTER_API_KEY)
      )
        throw invalid();
      try {
        return parseInterview(dialogueFormat.parse(JSON.parse(message.content)));
      } catch {
        throw invalid();
      }
    },
    async embed(texts) {
      if (!texts.length) return [];
      const result = embeddingResult.safeParse(
        await request('embeddings', {
          model: config.OPENROUTER_EMBEDDING_MODEL,
          input: texts,
          dimensions: EMBEDDING_DIMENSIONS,
          encoding_format: 'float',
        }),
      );
      if (!result.success || result.data.data.length !== texts.length) throw invalid();
      return result.data.data
        .sort((a, b) => a.index - b.index)
        .map(({ index, embedding }, i) => {
          if (index !== i || !embedding.some((value) => value !== 0)) throw invalid();
          vectorLiteral(embedding);
          return embedding;
        });
    },
  };
}
