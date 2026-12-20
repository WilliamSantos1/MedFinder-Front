import { visibleSkinChanges, skinFocus, swelling } from './skin-presentation.js';
import { positiveEvidenceText } from './negated-evidence.js';
import { reportedConcern } from './reported-concern.js';
import type { Source, Specialty } from '../../shared/contracts.js';
import { normalize } from './text.js';
import { patientProfile } from './patient.js';
import { currentReferralEvidence, symptomLedgerFromMessages } from './symptom-ledger.js';
import { matchClinicalCases } from './clinical-casebook.js';

const earSource: Source = {
  id: 'care-earache',
  title: 'Dor no ouvido: causas e quando procurar atendimento',
  url: 'https://www.nhs.uk/symptoms/earache/',
  publisher: 'NHS',
  excerpt:
    'Dor no ouvido pode ter diferentes causas. A persistência da dor e alterações de audição precisam de avaliação; objetos não devem ser introduzidos no ouvido.',
  isDemo: false,
};
const rashSource: Source = {
  id: 'care-rash',
  title: 'Alterações na pele e sinais que exigem atendimento',
  url: 'https://www.aad.org/public/everyday-care/itchy-skin/rash/rash-101',
  publisher: 'American Academy of Dermatology',
  excerpt:
    'A avaliação considera a aparência e a evolução das lesões. Dificuldade para respirar ou engolir exige atenção imediata.',
  isDemo: false,
};

const skinSource: Source = {
  id: 'care-itching',
  title: 'Coceira na pele: possíveis causas',
  url: 'https://www.nhs.uk/symptoms/itchy-skin/',
  publisher: 'NHS',
  excerpt:
    'Coceira pode acompanhar pele ressecada, irritada ou outras condições. A avaliação considera a pele e os demais sintomas.',
  isDemo: false,
};

/** Conservative injury signal; never converts an urgent complaint into an elective clinic search. */
export function earObjectConcern(messages: string[]) {
  return messages.some((message) => {
    const text = normalize(message);
    if (
      !/\bouvido\b/.test(text) ||
      !/\b(dor|doendo|doente|machuquei|feri|cocando|cocar|coceira)\b/.test(text)
    )
      return false;
    return [
      ...text.matchAll(
        /\b(usei|introduzi|coloquei|enfiei|meti)\b.{0,35}\b(lapis|caneta|grampo|palito|objeto)\b/g,
      ),
    ].some(
      (match) =>
        /\b(?:(?:para|pra) (?:cocar|limpar|cutucar)|(?:no|dentro do) (?:meu )?ouvido)\b/.test(
          text.slice(match.index!, match.index! + match[0].length + 65),
        ) && !/\b(?:nao|nunca)\s*$/.test(text.slice(Math.max(0, match.index! - 12), match.index)),
    );
  });
}

/** Reviewed descriptions, not raw model prose or diagnoses inferred from the clinic RAG. */
export function careExplanation(messages: string[], specialty?: Specialty | null) {
  const text = normalize(messages.join('\n'));
  if (earObjectConcern(messages))
    return {
      text: 'O desconforto no ouvido após o uso de um objeto pode estar relacionado a irritação ou lesão local. É necessário examinar o ouvido para esclarecer a causa.',
      sources: [earSource],
    };
  if (specialty?.id === 'pediatria' && /\b(?:costas|lombar|coluna)\b/.test(text))
    return {
      text: 'Pela idade informada e pelo relato de dor nas costas, sugiro começar pela Pediatria. O pediatra pode avaliar a dor, verificar se há relação com atividades ou lesões e orientar se é necessário outro especialista.',
      sources: [
        {
          id: 'care-child-back-pain',
          title: 'Dor nas costas em crianças e adolescentes',
          url: 'https://www.healthychildren.org/English/health-issues/conditions/orthopedic/Pages/Back-Pain-in-Children-Teens.aspx',
          publisher: 'American Academy of Pediatrics',
          excerpt:
            'Orientações para responsáveis sobre dor nas costas e situações em que a criança precisa de avaliação pediátrica.',
          isDemo: false,
        },
      ],
    };
  if (specialty?.id === 'otorrinolaringologia' && /\bouvido\b/.test(text))
    return {
      text: 'Dor ou coceira no ouvido pode ter diferentes causas, incluindo irritação e inflamação. O exame do ouvido ajuda a identificar o que está acontecendo.',
      sources: [earSource],
    };
  const active = positiveEvidenceText(
    currentReferralEvidence(messages, symptomLedgerFromMessages(messages)),
  );
  if (specialty?.id === 'dermatologia' && visibleSkinChanges(active)) {
    return {
      text:
        'Sugiro Dermatologia para examinar ' +
        skinFocus(active) +
        (swelling.test(active) ? ' e o inchaço' : '') +
        '.',
      sources: [rashSource],
    };
  }
  if (
    ['dermatologia', 'pediatria'].includes(specialty?.id ?? '') &&
    /\b(coceira|cocando|cocar|pele|manchas?)\b/.test(active)
  )
    return {
      text: 'A avaliação da pele ajuda a entender a queixa e a decidir se algum exame é necessário.',
      sources: [skinSource],
    };
  // Give a short, grounded explanation of WHY this specialty was selected,
  // without asking the small local LLM to invent a diagnosis or a rationale.
  // These reasons are editorial navigation rules, not official publisher advice.
  if (specialty) {
    const evidence = currentReferralEvidence(messages, symptomLedgerFromMessages(messages));
    const concern = reportedConcern(evidence);
    if (specialty.id === 'ortopedia' && concern?.startsWith('a dor no '))
      return {
        text:
          'Sugiro ' +
          specialty.name +
          ' para avaliar ' +
          concern +
          ' e verificar se há limitação de movimento.',
        sources: [] as Source[],
      };
    const scenario = matchClinicalCases(evidence, patientProfile(messages)).find((candidate) =>
      candidate.referrals.some((referral) => referral.id === specialty.id),
    );
    if (scenario)
      return {
        text: `O encaminhamento considera o conjunto das informações relatadas: ${scenario.reason}. Essa associação serve para orientar a avaliação presencial; não determina a causa nem confirma um diagnóstico.`,
        sources: [] as Source[],
      };
  }
  return {
    text: specialty
      ? 'Sugiro ' +
        specialty.name +
        ' para avaliar os sintomas que você descreveu. Na consulta, conte como eles evoluíram.'
      : 'O exame presencial pode ajudar a esclarecer a causa dos sintomas.',
    sources: [] as Source[],
  };
}
