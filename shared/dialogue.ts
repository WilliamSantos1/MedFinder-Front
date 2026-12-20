// Purely conversational turns do not change the patient, even if they name a relative.
// Match the entire question. A new symptom after a greeting must still go through triage.
function plain(message: string) {
  return message
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/^(?:(?:oi|ola|ei|bom dia|boa tarde|boa noite|med ?finder|por favor) )+/, '')
    .replace(/ (?:por favor|mesmo|mesmo hein|entao|aqui)$/, '')
    .replace(/\bvc\b/g, 'voce')
    .replace(/\b(?:q|oque)\b/g, 'que');
}

const person =
  '(?:(?:o |a )?(?:meu|minha|nosso|nossa) (?:outr[oa] )?[a-z]+|ele|ela|eu|a crianca|o paciente|a paciente)';
const askYears = new RegExp(
  '^(?:quantos? (?:anos?|meses) (?:(?:tem|tenho|tinha) ' +
    person +
    '|' +
    person +
    ' (?:tem|tenho|tinha)|tem|tenho)|' +
    person +
    ' (?:tem|tenho|tinha) quantos? (?:anos?|meses))$',
);
const askAge = new RegExp(
  '^(?:(?:qual|que) (?:e |era )?)?(?:a )?(?:minha )?idade' +
    '(?: (?:dele|dela|(?:tem|tenho) ' +
    person +
    '|d[oa] ' +
    person +
    '|que (?:eu )?(?:te )?(?:disse|falei|informei|passei)|' +
    person +
    ' (?:tem|tenho|tinha)))?$',
);

export function asksReportedAge(message: string) {
  const text = plain(message)
    .replace(
      /^(?:e |me (?:diz|diga|lembra|lembre) |(?:voce )?(?:se )?(?:lembra|recorda|sabe) (?:de |da )?|(?:pode |consegue )?me (?:dizer|lembrar) )/,
      '',
    )
    .replace(/^(?:que |qual )(?=idade$)/, '')
    .replace(/^(quantos? (?:anos?|meses)) (?:eu )?(?:te )?(?:disse|falei|informei) que /, '$1 ');
  return askYears.test(text) || askAge.test(text);
}

export function asksRecap(message: string) {
  const text = plain(message);
  if (
    /^(?:(?:o )?que (?:eu )?(?:ja )?(?:te )?(?:falei|contei|disse|informei|relatei) (?:sobre|d[oa]) (?:o |a )?(?:meu |minha )?(?:filh[oa]|pai|mae|el[ae]|sintomas?)|(?:qual (?:foi |era )?a |quais (?:foram |eram )?(?:os )?)(?:queixa|sintomas)(?: del[ae])?|(?:me )?(?:resume|resuma) (?:o |a )?(?:caso|conversa|relato)(?: (?:pra mim|ate agora))?)$/.test(
      text,
    )
  )
    return true;
  return (
    /^(?:(?:voce )?(?:se )?lembra|(?:o )?que (?:eu |ja |te )|quais? (?:foram |sao )?(?:os )?sintomas|(?:pode |poderia )?(?:resuma|resumir|relembre|recapitule)|resumo)\b/.test(
      text,
    ) &&
    /\b(?:falei|disse|contei|relatei|informei|mencionei|conversa|relato|sintomas|queixa|caso)(?: (?:antes|ate agora|para voce|pra voce|anteriormente|del[ae]|(?:d[oa]|sobre (?:o |a )?)(?: )?(?:meu|minha) filh[oa]))?$/.test(
      text,
    )
  );
}

export function appQuestion(message: string): 'about' | 'greeting' | 'ai' | null {
  const text = plain(message).replace(/\bmed finder\b/g, 'medfinder');
  if (
    /^(?:medfinder|ola|oi|oi+e?|ei|bom dia|boa tarde|boa noite|tudo bem|como vai|ta ai|voce esta ai|ta por ai|pode me ajudar|me ajuda)$/.test(
      text,
    )
  )
    return 'greeting';
  if (
    /^(?:(?:o )?medfinder |voce )?(?:e (?:uma? )?(?:ia|inteligencia artificial|robo)|usa (?:uma? )?(?:ia|ollama|inteligencia artificial)|tem respostas prontas|como voce responde|suas respostas sao prontas)$/.test(
      text,
    )
  )
    return 'ai';
  if (
    /^(?:(?:pra|para) (?:que|que serve|o que|q serve)|como (?:funciona|usar|eu uso|posso usar|se usa)|(?:o )?que (?:e|faz)) (?:o |a )?(?:medfinder|voce|esse (?:app|aplicativo|chat)|isso)(?: serve| faz| funciona)?$/.test(
      text,
    ) ||
    /^(?:(?:o )?medfinder |voce )?(?:serve (?:pra|para) (?:o )?que|funciona como|faz o que|pode (?:me )?fazer o que)$/.test(
      text,
    ) ||
    /^(?:quem (?:e voce|voce e)|(?:o )?que (?:o medfinder|voce) (?:pode fazer|consegue fazer|faz|e)(?: por mim)?|como (?:voce )?(?:pode me ajudar|funciona)|o que voce faz aqui|para que voce serve|qual (?:e )?(?:a )?(?:sua funcao|a funcao do medfinder|o objetivo do medfinder)|me (?:explique|explica|fale sobre) o medfinder|ajuda)$/.test(
      text,
    )
  )
    return 'about';
  return null;
}

export function asksReferralReason(message: string) {
  return /^(?:(?:mas |e )?(?:por ?que|pq|por qual motivo)(?: (?:essa (?:area|especialidade|indicacao|sugestao)|(?:voce )?(?:indicou|escolheu|sugeriu|recomendou) (?:essa (?:area|especialidade)|isso)|isso))?|como (?:voce )?chegou (?:a essa conclusao|nessa (?:indicacao|especialidade))|(?:qual|que) (?:foi )?(?:a )?especialidade (?:que )?(?:voce )?(?:sugeriu|indicou|recomendou))$/.test(
    plain(message),
  );
}
