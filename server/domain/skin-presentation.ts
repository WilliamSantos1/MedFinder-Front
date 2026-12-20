// Use only normalized, affirmative evidence from the current patient. An
// anatomical word or isolated swelling cannot establish a skin complaint.
const lesion = /\b(?:manchas?|bolinhas?|papulas?|placas?|erupcao|brotoeja|lesoes|lesao)\b/;
const externalSite =
  /\b(?:pescoco|nuca|bracos?|pernas?|tronco|rosto|costas|maos?|barriga|ombros?|joelhos?|cotovelos?|pe|pes|corpo)\b/;
const surface = /\b(?:pele|cutane[ao]s?|epiderme|superficie da pele)\b/;
const appearance =
  /\b(?:vermelh[ao]s?|avermelhad[ao]s?|rosad[ao]s?|coceira|cocam?|cocando|descam\w*)\b/;
const distinctComplaint =
  /\b(?:nodulos?|carocos?|massas?|inguas?|tireoide|por dentro|sob a pele|embaixo da pele|trauma|queda|batida|pancada|torci|acidente|fratura|apos (?:o )?treino)\b/;

export function visibleSkinChanges(text: string) {
  if (!lesion.test(text) || distinctComplaint.test(text)) return false;
  if (/\bnao (?:e|sao|esta|estao) (?:na |da )?pele\b/.test(text)) return false;
  if (surface.test(text)) return true;
  if (
    /\b(?:olhos?|vista|visao|enxergo|boca|lingua|garganta|dentes?|unhas?|vulva|vagina|penis|exame|radiografia|ressonancia)\b/.test(
      text,
    )
  )
    return false;
  return (
    externalSite.test(text) &&
    (appearance.test(text) || /\b(?:papulas|bolinhas|erupcao|brotoeja)\b/.test(text))
  );
}

export const swelling = /\b(?:inchaco|inchou|inchad[ao]s?|inchando|edema)\b/;
export const airwayQuestion = 'Há dificuldade para respirar ou engolir agora?';

export function skinFocus(text: string) {
  const spots = /\bmanchas\b/.test(text);
  const bumps = /\bbolinhas\b/.test(text);
  if (spots && bumps) return 'as manchas e as bolinhas na pele';
  if (bumps) return 'as bolinhas na pele';
  if (spots) return 'as manchas na pele';
  return 'as alterações na pele';
}

export const eruptionQuestion =
  'Há febre, dor nas manchas ou elas estão se espalhando rapidamente?';

// A short negative only answers the question actually asked. A previous
// "sem outros sintomas" must not clear new swelling described later.
export function skinCheck(evidence: string, latest: string, previous: readonly string[] = []) {
  const noOtherSigns =
    /\b(?:sem (?:outros? (?:sintomas?|sinais)|mais sintomas)|nao (?:senti|tenho|sinto|percebi|notei) (?:nenhum|outro)|nenhum outro|nada alem disso)\b/;
  if (noOtherSigns.test(latest)) return;
  if (swelling.test(evidence)) {
    if (
      previous.includes(airwayQuestion) ||
      /\b(?:sem|nao (?:tenho|sinto|ha|tem)) dificuldade (?:para|pra|de|em) (?:engolir|respirar)\b/.test(
        latest,
      )
    )
      return;
    return {
      question: airwayQuestion,
      answer:
        'Pelas alterações na pele, sugiro Dermatologia. Como há inchaço, se estiver difícil respirar ou engolir, ligue para o SAMU 192 agora.',
    };
  }
  if (
    /\b(?:coceira|prurido|cocando|cocam?)\b/.test(evidence) &&
    /\bmanchas\b/.test(evidence) &&
    !previous.includes(eruptionQuestion) &&
    !/\b(?:sem febre|nao (?:tenho|tem|ha) febre)\b/.test(latest)
  ) {
    return {
      question: eruptionQuestion,
      answer:
        'Pelas manchas e pela coceira, a área mais indicada é Dermatologia. Antes de buscar as clínicas, quero verificar se é preciso atendimento ainda hoje.',
    };
  }
}

export function skinFollowUpAlert(questions: readonly string[] | undefined, reply: string) {
  if (
    !questions?.length ||
    !/^(?:sim\b|tenho sim\b|tenho[.! ]*$|um pouco\b|muita\b|para (?:respirar|engolir)\b|so (?:para |pra )?(?:respirar|engolir)\b)/.test(
      reply,
    )
  )
    return null;
  if (questions.includes(airwayQuestion)) return 'emergency';
  if (questions.includes(eruptionQuestion)) return 'prompt';
  return null;
}
