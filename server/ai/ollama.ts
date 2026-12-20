import { z } from 'zod';
import {
  dialogueFormat,
  parseInterview,
  presentationFormat,
  type ChatResponse,
} from '../../shared/contracts.js';
import type { Config } from '../config.js';
import {
  careInstructions,
  careInput,
  localInstructions,
  presentationInstructions,
  wordingGoal,
} from './prompt.js';
import { ProviderError, vectorLiteral, type AIProvider } from './provider.js';

type Failure = NonNullable<NonNullable<ChatResponse['processing']>['errorCode']>;

// Only messages constructed here reach the browser. Ollama's raw error and the
// failed prompt may include private user information.
export class OllamaError extends ProviderError {
  constructor(
    code: Failure,
    message: string,
  ) {
    super(code, message);
    this.name = 'OllamaError';
  }
}

const KEEP_ALIVE = '15m';
const MODEL_CHECK_TTL_MS = 60_000;
const modelDetails = z.object({
  remote_model: z.string().nullish(),
  remote_host: z.string().nullish(),
  details: z.object({ format: z.string() }).optional(),
  capabilities: z.array(z.string()).default([]),
});
const chatResult = z.object({
  done: z.literal(true),
  done_reason: z.string().optional(),
  message: z.object({
    role: z.literal('assistant'),
    content: z.string().min(1).max(8000),
  }),
});
const embeddingResult = z.object({ embeddings: z.array(z.array(z.number().finite())) });

const timedOut = () =>
  new OllamaError(
    'timeout',
    'Ollama com tempo esgotado. Aguarde o carregamento do modelo e tente outra vez. Confira OLLAMA_TIMEOUT_MS no .env.',
  );
const invalidOutput = () =>
  new OllamaError(
    'invalid_output',
    'O Ollama respondeu, mas o resultado não passou na validação do formato. Execute npm run diagnostico para testar o modelo.',
  );

function httpError(status: number, details: string, model: string) {
  if (status === 404)
    return new OllamaError('missing_model', 'Modelo local ausente. Execute: ollama pull ' + model);
  if (status === 429 || status === 503)
    return new OllamaError(
      'busy',
      'O Ollama está ocupado. Aguarde a geração em andamento e tente novamente.',
    );
  if (
    /out of memory|requires more (?:system )?memory|not enough (?:free )?memory|allocat.*(?:buffer|memory)|insufficient memory|cuda_malloc|unable to allocate/i.test(
      details,
    )
  )
    return new OllamaError(
      'memory',
      'O Ollama não conseguiu reservar memória para o modelo. Feche outros aplicativos ou modelos em uso e tente novamente.',
    );
  if (status === 400 || status === 422)
    return new OllamaError(
      'incompatible',
      'O Ollama recusou o formato da solicitação. Confira a versão do Ollama e o modelo configurado com npm run diagnostico.',
    );
  return new OllamaError(
    'http',
    'O serviço local respondeu com erro HTTP ' +
      status +
      '. Execute npm run diagnostico e confira o log do Ollama.',
  );
}

export function createOllamaProvider(config: Config, transport: typeof fetch = fetch): AIProvider {
  const base = new URL(config.OLLAMA_BASE_URL).origin;
  const modelChecks = new Map<string, number>();
  let disableThinkOption = false;

  async function post(
    path: 'chat' | 'show' | 'embed',
    body: Record<string, unknown>,
    timeout = config.OLLAMA_TIMEOUT_MS,
  ): Promise<unknown> {
    const signal = AbortSignal.timeout(Math.max(1, Math.ceil(timeout)));
    try {
      const response = await transport(base + '/api/' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        redirect: 'error',
        signal,
      });
      const raw = await response.text();
      if (!response.ok) {
        if (
          path === 'chat' &&
          response.status === 400 &&
          'think' in body &&
          /(?:does not support|unsupported|unknown field|invalid).*think/i.test(raw)
        ) {
          disableThinkOption = true;
        }
        throw httpError(response.status, raw, String(body.model));
      }
      try {
        return JSON.parse(raw);
      } catch {
        throw invalidOutput();
      }
    } catch (error) {
      if (error instanceof OllamaError) throw error;
      if (
        signal.aborted ||
        (error instanceof Error && ['TimeoutError', 'AbortError'].includes(error.name))
      )
        throw timedOut();
      throw new OllamaError(
        'offline',
        'Ollama indisponível em ' +
          base +
          '. Abra o Ollama e confira se OLLAMA_BASE_URL no .env usa a mesma porta do serviço.',
      );
    }
  }

  async function requireLocalModel(model: string, capability: 'embedding' | 'completion') {
    const cacheKey = model + ':' + capability;
    if ((modelChecks.get(cacheKey) ?? 0) > Date.now()) return;
    const details = modelDetails.safeParse(
      await post('show', { model }, Math.min(config.OLLAMA_TIMEOUT_MS, 15000)),
    );
    if (details.success && (details.data.remote_model || details.data.remote_host))
      throw new OllamaError(
        'remote_model',
        'O MedFinder exige modelos locais. Modelos remotos/cloud não são permitidos neste modo.',
      );
    if (!details.success || details.data.details?.format.toLowerCase() !== 'gguf')
      throw new OllamaError(
        'incompatible',
        'Não consegui verificar o modelo GGUF local ' +
          model +
          '. Confira sua versão do Ollama e o modelo instalado.',
      );
    if (!details.data.capabilities.includes(capability))
      throw new OllamaError(
        'incompatible',
        'O Ollama não confirmou a capacidade ' +
          capability +
          ' para ' +
          model +
          '. Confira os modelos no .env e a versão do Ollama.',
      );
    modelChecks.set(cacheKey, Date.now() + MODEL_CHECK_TTL_MS);
  }

  return {
    mode: 'ollama',
    modelName: config.OLLAMA_MODEL,
    embeddingDimensions: config.OLLAMA_EMBEDDING_DIMENSIONS,
    embeddingModel:
      'ollama:' + config.OLLAMA_EMBEDDING_MODEL + ':' + config.OLLAMA_EMBEDDING_DIMENSIONS,

    async checkAvailability() {
      await requireLocalModel(config.OLLAMA_MODEL, 'completion');
    },

    async embed(texts) {
      if (!texts.length) return [];
      await requireLocalModel(config.OLLAMA_EMBEDDING_MODEL, 'embedding');
      const result = embeddingResult.safeParse(
        await post('embed', {
          model: config.OLLAMA_EMBEDDING_MODEL,
          input: texts,
          truncate: false,
          keep_alive: KEEP_ALIVE,
        }),
      );
      if (!result.success || result.data.embeddings.length !== texts.length)
        throw new OllamaError(
          'invalid_output',
          'Lote de embeddings locais inválido ou incompleto.',
        );
      for (const embedding of result.data.embeddings)
        vectorLiteral(embedding, config.OLLAMA_EMBEDDING_DIMENSIONS);
      return result.data.embeddings;
    },

    async generate(input) {
      await requireLocalModel(config.OLLAMA_MODEL, 'completion');
      const choices = (input.specialties ?? []).map((item) => item.name).sort();
      const conclude =
        (input.roundsRemaining === 0 || Boolean(input.initialDetailsComplete)) &&
        choices.length > 0;
      const required = input.requiredTopics ?? [];
      const presentation = input.presentation;
      // Keep messages from unrelated patients out of greetings and explanations of the app.
      const urgency = z.enum(['uncertain', 'routine', 'prompt', 'emergency']);
      const reply = dialogueFormat.shape.reply;
      // Leave room for a change of intent even when data collection is pending.
      const conversational = /[?]|^(?:qual|como|por que|me |o que|lembra|pra que|para que)/i.test(
        input.message,
      );
      const schema = presentation
        ? presentationFormat
        : conversational
          ? dialogueFormat
          : conclude
            ? z
                .object({ urgency, specialty: z.object({ name: z.enum(choices) }).strict(), reply })
                .strict()
            : required.length
              ? z
                  .object({
                    urgency,
                    reply,
                    questions: z
                      .array(z.object({ topic: z.enum(required), text: z.string() }).strict())
                      .length(required.length),
                  })
                  .strict()
              : dialogueFormat;
      const format = z.toJSONSchema(schema);
      const instructions = presentation
        ? presentationInstructions(presentation)
        : conversational
          ? careInstructions
          : localInstructions(input, conclude);
      const content = presentation
        ? JSON.stringify({ currentMessage: input.message })
        : careInput(input);
      const deadline = performance.now() + config.OLLAMA_TIMEOUT_MS;
      // At most one retry, sharing the same generation timeout. Never retry a
      // missing/remote model, an overloaded server or a memory/connection failure.
      for (let attempt = 0; ; attempt++) {
        const remaining = deadline - performance.now();
        if (remaining <= 0) throw timedOut();
        const sendThink = !disableThinkOption;
        try {
          const raw = await post(
            'chat',
            {
              model: config.OLLAMA_MODEL,
              stream: false,
              ...(sendThink ? { think: false } : {}),
              format,
              messages: [
                {
                  role: 'system',
                  content:
                    instructions +
                    '\nJSON: ' +
                    JSON.stringify(format) +
                    (!presentation && !conversational ? wordingGoal(input, conclude) : '') +
                    (attempt
                      ? '\nResponda em JSON compacto. Use frases breves e somente os campos pedidos.'
                      : ''),
                },
                { role: 'user', content },
              ],
              options: {
                temperature: attempt ? 0 : 0.25,
                num_ctx: 4096,
                num_predict: attempt ? 448 : 256,
              },
              keep_alive: KEEP_ALIVE,
            },
            remaining,
          );
          if (
            raw &&
            typeof raw === 'object' &&
            'done_reason' in raw &&
            raw.done_reason === 'length'
          )
            throw new OllamaError(
              'truncated',
              'A IA local parou antes de terminar a resposta. Teste o modelo com npm run diagnostico.',
            );
          const result = chatResult.safeParse(raw);
          if (!result.success || (result.data.done_reason && result.data.done_reason !== 'stop'))
            throw invalidOutput();
          try {
            const parsed = JSON.parse(result.data.message.content);
            if (presentation)
              return {
                ...presentationFormat.parse(parsed),
                intent: 'about',
                questions: [],
                urgency: 'uncertain',
                specialty: null,
              };
            const draft = parseInterview(
              conversational
                ? parsed
                : conclude
                  ? { ...parsed, questions: [] }
                  : required.length
                    ? { specialty: null, ...parsed }
                    : parsed,
            );
            return draft;
          } catch {
            throw invalidOutput();
          }
        } catch (error) {
          if (
            attempt ||
            !(error instanceof OllamaError) ||
            !(
              error.code === 'truncated' ||
              error.code === 'invalid_output' ||
              (sendThink && disableThinkOption && error.code === 'incompatible')
            )
          )
            throw error;
        }
      }
    },
  };
}
