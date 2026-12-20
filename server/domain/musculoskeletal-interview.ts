import type { ChatContext, ClarificationTopic } from '../../shared/contracts.js';
import { normalize } from './text.js';
import { positiveEvidenceText } from './negated-evidence.js';
import { hasMusculoskeletalLocation } from './clinical-vocabulary.js';
import { assessDetail, clarificationQuestions } from './clarification.js';

const jointOrBack =
  /\b(?:costas|coluna|lombar|ombro|ombros|joelho|joelhos|tornozelo|tornozelos|pe|pes|quadril|cotovelo|punho|punhos|braco|bracos|perna|pernas|articulacao|articulacoes|pescoco|cervical)\b/;
const pain = /\b(?:dor|dores|doendo|doi|dolorid\w*|inc[oô]modo|incomodo|desconforto)\b/;
const explicitlyDefinedCare =
  /\b(?:diagnosticad[ao]|diagnostico confirmado|ja tenho diagnostico|fratura confirmada|entorse confirmada|encaminhamento medico)\b/;

export function nonspecificBackPain(messages: string[]) {
  const text = positiveEvidenceText(messages.join('\n'));
  return needsMusculoskeletalIntake(messages) && /\b(?:costas|coluna|lombar)\b/.test(text) &&
    !/\b(?:apos (?:uma )?queda|caiu|cai|pancada|trauma|acidente|fratura|escoliose|hernia de disco|lesao|treino|carregar peso|esforco|exercicio|corrida|ao movimentar)\b/.test(
      text.replace(/\b(?:nao|nunca) (?:caiu|cai|sofreu queda|fez esforco)\b/g, ''),
    );
}

export function needsMusculoskeletalIntake(messages: string[]): boolean {
  const text = normalize(messages.join(' '));
  return (jointOrBack.test(text) || hasMusculoskeletalLocation(text)) &&
    pain.test(text) && !explicitlyDefinedCare.test(text);
}

export function musculoskeletalIntakeTopics(
  messages: string[],
  previous?: ChatContext['care'],
): ClarificationTopic[] {
  if (!needsMusculoskeletalIntake(messages)) return [];
  const assessment = assessDetail(messages);
  const shortAnswer = normalize(messages.at(-1) ?? '').trim();
  if (
    previous?.questions.includes('associated_symptoms') &&
    /^(?:nao|nenhum|nenhuma|nada|nao tenho|nao sinto|nao percebi|nenhum deles|nenhuma delas)[.! ]*$/.test(shortAnswer)
  ) {
    assessment.known.add('associated_symptoms');
  }
  for (const answered of previous?.answeredTopics ?? []) assessment.known.add(answered);
  const desired: ClarificationTopic[] = [
    'onset_duration',
    'associated_symptoms',
    'trigger',
  ];
  const enough =
    assessment.known.has('onset_duration') &&
    assessment.known.has('associated_symptoms') &&
    (assessment.known.has('trigger') ||
      assessment.known.has('pattern') ||
      assessment.known.has('impact'));
  if (nonspecificBackPain(messages) && !assessment.known.has('prior_history') &&
      !assessment.known.has('pattern') && !assessment.known.has('impact')) {
    desired.push('prior_history');
  } else if (enough) return [];
  return clarificationQuestions(assessment, desired, previous);
}
