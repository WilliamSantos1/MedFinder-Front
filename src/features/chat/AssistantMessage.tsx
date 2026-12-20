import { AlertTriangle, ArrowUpRight, BookOpen, HeartPulse, Phone } from 'lucide-react';
import type { ChatResponse } from '../../../shared/contracts';
import { ClinicCard } from '../clinics/ClinicCard';
import { ResponseFeedback } from './ResponseFeedback';

const sourceLabels = {
  model: 'A IA escreveu a resposta, que passou pelas verificações do MedFinder.',
  mixed: 'A IA redigiu o texto e o MedFinder completou a idade ou a especialidade já verificada.',
  memory: 'Usei as informações que você forneceu neste atendimento.',
  system: 'O texto principal vem do MedFinder.',
  catalog: 'Os dados vêm do catálogo de clínicas.',
  safety: 'Este aviso segue as regras de segurança do MedFinder.',
};
const messages: Partial<Record<ChatResponse['status'], string>> = {
  specialty_unrecognized:
    'Não foi possível reconhecer a especialidade sugerida. Nenhuma clínica foi selecionada automaticamente.',
  specialty_not_registered:
    'Especialidade sugerida ainda não cadastrada ou habilitada no catálogo. Nenhuma outra especialidade foi escolhida em seu lugar.',
  no_matching_clinics:
    'Nenhuma clínica do catálogo corresponde a esta consulta e aos filtros escolhidos.',
};
interface Coordinates {
  latitude: number;
  longitude: number;
}

export function AssistantMessage({
  response,
  userLocation,
}: {
  response: ChatResponse;
  userLocation: Coordinates | null;
}) {
  const trace = response.processing;
  const urgent = response.urgency === 'emergency' || response.urgency === 'prompt';

  const shortTurn =
    !urgent &&
    !response.specialty &&
    !response.clinics.length &&
    response.mode !== 'safety' &&
    response.mode !== 'fallback' &&
    response.mode !== 'catalog' &&
    (response.status === 'ok' || response.status === 'needs_information');
  return (
    <article className={`assistant-message ${urgent ? 'urgent-message' : ''}`}>
      <div className="message-author">
        <HeartPulse size={15} /> MedFinder{' '}
        <span>
          {response.mode === 'demo'
            ? 'DEMONSTRAÇÃO'
            : response.mode === 'fallback'
              ? 'INFORMAÇÃO LIMITADA'
              : urgent
                ? 'ATENÇÃO'
                : response.mode === 'catalog'
                  ? 'CATÁLOGO'
                  : response.mode === 'safety'
                    ? 'SEGURANÇA'
                    : trace?.answerSource === 'memory'
                      ? 'MEMÓRIA'
                      : trace?.inference === 'skipped' || trace?.inference === 'failed'
                        ? 'RESPOSTA LOCAL'
                        : response.mode === 'ollama'
                          ? 'IA LOCAL'
                          : response.mode === 'openrouter'
                            ? 'IA · OPENROUTER'
                            : 'IA · ORIENTAÇÃO'}
        </span>
      </div>
      {urgent && (
        <h3 className="urgent-title">
          <AlertTriangle size={20} />
          {response.urgency === 'emergency'
            ? 'Busque ajuda imediatamente'
            : 'Procure avaliação presencial'}
        </h3>
      )}
      <p className="answer-text">{response.answer}</p>
      {response.urgency === 'emergency' && (
        <a className="emergency-button" href="tel:192">
          <Phone size={17} /> Ligar para o SAMU 192
        </a>
      )}
      {response.specialty && (
        <div className="specialty-suggestions">
          <section>
            <small>
              {response.intent === 'care_navigation'
                ? urgent
                  ? 'Área relacionada à avaliação'
                  : response.specialty.id === 'clinica-medica'
                    ? 'Atendimento inicial'
                    : 'Especialidade sugerida'
                : 'Especialidade pesquisada'}
            </small>
            <h3>{response.specialty.name}</h3>
            {response.specialty.reason && <p>{response.specialty.reason}</p>}
          </section>
        </div>
      )}
      {messages[response.status] && <p className="empty-inline">{messages[response.status]}</p>}
      {response.questions.length > 0 && (
        <div className="follow-up">
          <ul
            className={
              response.questions.length === 1
                ? 'single-question'
                : 'question-box list-disc list-inside'
            }
          >
            {response.questions.map((question) => (
              <li key={question}>{question}</li>
            ))}
          </ul>
        </div>
      )}
      {!urgent && response.clinics.length > 0 && (
        <section className="chat-clinics">
          <h3>Opções no catálogo</h3>
          <p className="result-note">
            {response.locationUsed ? 'Ordenado por proximidade. ' : ''}
            Filtros aplicados no envio. Confirme cobertura e disponibilidade diretamente com a
            clínica.
          </p>
          {response.clinics.map((clinic) => (
            <ClinicCard key={clinic.id} clinic={clinic} compact userLocation={userLocation} />
          ))}
        </section>
      )}
      {response.ragStatus === 'unavailable' && (
        <p className="result-note">
          Os textos complementares das clínicas estão indisponíveis. Os dados do catálogo continuam
          disponíveis acima.
        </p>
      )}
      {response.ragStatus === 'not_indexed' && (
        <p className="result-note">
          Ainda não há informações complementares destas clínicas. Consulte as fontes dos cadastros.
        </p>
      )}
      {response.sources.length > 0 && (
        <details className="source-details">
          <summary>
            <BookOpen size={14} />
            {response.sources.length}{' '}
            {response.sources.length === 1 ? 'fonte consultada' : 'fontes consultadas'}
          </summary>
          <ul>
            {response.sources.map((source) => (
              <li key={source.id}>
                {source.url ? (
                  <a href={source.url} target="_blank" rel="noopener noreferrer">
                    {source.title}
                    <ArrowUpRight size={14} />
                  </a>
                ) : (
                  <strong>{source.title}</strong>
                )}
                <small>
                  {source.publisher}
                  {source.isDemo && ' · Texto fictício de demonstração'}
                </small>
                <p>{source.excerpt}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className={shortTurn ? 'turn-tools compact-turn' : 'turn-tools'}>
        {trace && response.mode !== 'demo' && (
          <details className="source-details processing-details">
            <summary>
              {trace.inference === 'completed'
                ? trace.model +
                  ' · ' +
                  (trace.elapsedMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 }) +
                  ' s'
                : trace.inference === 'failed'
                  ? 'Falha na consulta ao modelo'
                  : 'Sem geração por IA'}
            </summary>
            {trace.answerSource && <p>{sourceLabels[trace.answerSource]}</p>}
            {trace.inference === 'failed' && (
              <p>
                {trace.model} · {trace.errorCode ?? 'provider'} ·{' '}
                {(trace.elapsedMs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} s
                {response.mode === 'fallback' && ' · Nenhuma orientação foi gerada.'}
              </p>
            )}
            {trace.inference === 'completed' && (
              <p>
                O modelo analisou a mensagem e o contexto disponível.
                {trace.generatedQuestions > 0 &&
                  ' A IA escreveu ' +
                    trace.generatedQuestions +
                    (trace.generatedQuestions === 1 ? ' pergunta.' : ' perguntas.')}
                {response.questions.length > trace.generatedQuestions &&
                  ' O sistema incluiu perguntas de verificação.'}
                {trace.referralByModel &&
                  ' A especialidade proposta pela IA passou pela validação do sistema.'}
                {response.specialty &&
                  !trace.referralByModel &&
                  !urgent &&
                  (response.specialty.id === 'clinica-medica'
                    ? ' O relato ainda não permitiu escolher uma área específica.'
                    : ' O sistema selecionou a especialidade com base nos sinais relatados.')}
              </p>
            )}
            <p>
              {
                {
                  skipped: 'O RAG de clínicas não foi consultado.',
                  available: 'O RAG recuperou documentos das clínicas selecionadas.',
                  not_indexed: 'Sem documentos de clínicas indexados para esta consulta.',
                  no_matches: 'O RAG não encontrou trechos relevantes das clínicas selecionadas.',
                  unavailable: 'O RAG de clínicas está indisponível.',
                }[response.ragStatus]
              }
            </p>
          </details>
        )}
        {!shortTurn && <p className="response-notice">{response.notice}</p>}
        <ResponseFeedback response={response} />
      </div>
    </article>
  );
}
