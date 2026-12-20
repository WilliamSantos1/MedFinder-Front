import type { ChatResponse, ModelAnswer, Specialty } from '../../shared/contracts.js';
import type { PatientProfile } from '../domain/patient.js';

export const EMBEDDING_DIMENSIONS = 1536;
export interface AIProvider {
  mode: 'demo' | 'openai' | 'ollama' | 'openrouter';
  modelName?: string;
  embeddingDimensions: number;
  embeddingModel: string;
  checkAvailability?(): Promise<void>;
  embed(texts: string[]): Promise<number[][]>;
  generate(input: {
    message: string;
    presentation?: 'about' | 'greeting';
    previousReply?: string;
    reportedConcern?: string;
    initialDetailsComplete?: boolean;
    history: string[];
    specialties?: Specialty[];
    previousQuestions?: string[];
    symptomState?: import('../domain/symptom-ledger.js').SymptomFact[];
    previousSpecialtyId?: string | null;
    interview?: Array<{
      topics: import('../../shared/contracts.js').ClarificationTopic[];
      answer: string;
    }>;
    patient?: PatientProfile;
    requiredTopics?: import('../../shared/contracts.js').ClarificationTopic[];
    answeredTopics?: import('../../shared/contracts.js').ClarificationTopic[];
    roundsRemaining?: number;
  }): Promise<ModelAnswer>;
}

export function externalProvider(mode: AIProvider['mode']) {
  if (mode === 'openrouter') return 'OpenRouter';
  if (mode === 'openai') return 'OpenAI';
  return null;
}

// Only fixed, reviewed messages may propagate to a client. Never put a raw
// provider response, credentials or an exception from fetch in this error.
export class ProviderError extends Error {
  constructor(
    readonly code: NonNullable<NonNullable<ChatResponse['processing']>['errorCode']>,
    message: string,
  ) {
    super(message);
    this.name = 'ProviderError';
  }
}

export class ConsentRequiredError extends Error {
  readonly statusCode = 400;
  constructor(provider: string) {
    super(
      'Para usar a IA, marque a autorização de envio de dados ao serviço ' +
        provider +
        ' e envie novamente.',
    );
  }
}

export function vectorLiteral(embedding: number[], dimensions = EMBEDDING_DIMENSIONS) {
  if (
    !Array.isArray(embedding) ||
    embedding.length !== dimensions ||
    embedding.some((n) => !Number.isFinite(n)) ||
    embedding.every((n) => n === 0)
  ) {
    throw new Error(
      'Embedding inválido ou incompatível. Reindexe a base com o modelo configurado.',
    );
  }
  return `[${embedding.join(',')}]`;
}
