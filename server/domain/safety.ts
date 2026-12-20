import { visibleSkinChanges, swelling } from './skin-presentation.js';
import { positiveEvidenceText } from './negated-evidence.js';
import { normalize } from './text.js';
import { casebookUrgency } from './clinical-casebook.js';

const emergencyPatterns = [
  /\b(?:dor|aperto|pressao|peso) (?:forte |intens[ao] )?(?:no|em meu|em) peito\b/g,

  /\b(?:falta de ar|dificuldade (?:para|de|em) respirar|nao consigo respirar|nao consegue respirar|nao esta conseguindo respirar|sufocando|sem conseguir respirar)\b/g,

  /\b(?:rosto|boca) (?:esta |ficou )?(?:tort[ao]|caid[ao])\b/g,

  /\b(?:fala enrolada|nao consigo falar|fraqueza (?:em|de) um lado|paralisia|convulsao|convulsionando)\b/g,

  /\b(?:desmai(?:ei|ou|ando)|inconsciente|perda de consciencia)\b/g,

  /\b(?:sangramento (?:intenso|incontrolavel)|vomit(?:ei|ando) sangue|overdose|envenenamento)\b/g,

  /\b(?:quero (?:me matar|morrer)|vou me matar|suicidio|me machucar agora)\b/g,

  /\b(?:lingua|garganta|labios) (?:esta |estao |ficou |ficaram )?(?:inchad[ao]s?|inchando)\b/g,

  /\b(?:pior dor de cabeca|dor de cabeca (?:subita|explosiva))\b/g,

  /\b(?:perda (?:subita )?de visao|nao consigo enxergar)\b/g,

  /\b(?:perfurei|machuquei|feri) (?:o|meu) olho\b/g,

  /\bdor (?:abdominal|na barriga|no estomago) (?:muito )?(?:forte|intensa|subita)\b/g,

  /\bdor (?:muito )?(?:forte|intensa|subita) (?:na barriga|no estomago|abdominal)\b/g,

  /\b(?:queimadura|queimado|queimada) (?:grave|extensa|muito grande|em grande parte do corpo)\b/g,

  /\b(?:levei|sofri|tomou|recebeu) (?:um )?choque eletrico\b/g,

  /\b(?:afogamento|esta se afogando|quase se afogou)\b/g,

  /\b(?:ferimento|tiro|baleado|baleada) (?:por |com )?(?:arma de fogo|bala)?\b/g,

  /\b(?:facada|ferimento por arma branca)\b/g,

  /\b(?:acidente grave|atropelamento|capotamento)\b/g,

  /\b(?:gravida|gestante)\b.{0,45}\b(?:sangramento intenso|hemorragia|desmaiou|desmaio)\b/g,
];

function affirmed(text: string, pattern: RegExp) {
  pattern.lastIndex = 0;

  return [...text.matchAll(pattern)].some((match) => {
    const before = text.slice(
      Math.max(0, match.index - 50),
      match.index,
    );

    // Negate only explicit, immediately adjacent denial. Ambiguity stays cautious.
    return !/(?:\bnao (?:tenho|tem|teve|sinto|sente|apresento|apresenta|esta com|estou com|ha)|\bsem|\bnego|\bnem|\bausencia de)\s+(?:mais\s+)?$/.test(
      before,
    );
  });
}

// Ministério da Saúde, sinais neurológicos de alerta. Triage must not
// wait for an inference or be downgraded by a less urgent eye-only rule.
export function visualAlert(messages: string[]) {
  const text = positiveEvidenceText(messages.join('\n'))
    .replace(/\bnao (?:esta|estou|fica|fico|sente) (?:mais )?(?:tont[ao]|tontura)\b/g, ' ');
  const altered = /\b(?:(?:visao|vista) (?:ficou |esta |ta )?(?:turva|embacada|dupla)|dificuldade (?:para|de|em) (?:ver|enxergar)|nao (?:consigo|consegue) enxergar)\b/.test(text);
  if (!altered) return null;
  if (/\b(?:tonturas?|tont[oa]|vertigem|desequilibrio|perda de equilibrio)\b/.test(text)) return 'balance';
  return /\b(?:de repente|subit\w*|repentinamente|de uma hora para outra)\b/.test(text) ? 'sudden' : null;
}

export function detectUrgency(
  messages: string[],
): 'emergency' | 'prompt' | null {
  // Mechanism+sign combinations from reviewed clinical referral scenarios.
  // Runs BEFORE the LLM and the elective catalog.
  if (visualAlert(messages)) return 'emergency';
  const affirmedText = positiveEvidenceText(messages.join('\n'));
  const rash = visibleSkinChanges(affirmedText);
  // Check across turns before any elective appointment.
  if (/\b(?:inchaco (?:na|nos?|dos?|da) (?:lingua|labios?|garganta)|(?:lingua|labios?|garganta) (?:inchou|incharam|fechando|esta fechando))\b/.test(affirmedText) ||
      ((rash || swelling.test(affirmedText)) &&
        /\b(?:dificuldade (?:para|pra|de|em) (?:engolir|respirar|deglutir)|nao (?:consigo|consegue) (?:engolir|respirar)|garganta fechou)\b/.test(affirmedText))) return 'emergency';
  const casebookAlert = casebookUrgency(messages);
  if (casebookAlert === 'emergency') return casebookAlert;

  const normalizedMessages =
    messages.map(normalize);

  // The location can be a short answer to "onde dói?" on a later turn.
  const backPain = affirmed(
    normalizedMessages.join(' '),
    /\b(?:dor(?:es)? (?:nas costas|lombar|na lombar|na coluna)|costas (?:estao )?doendo)\b/g,
  );
  if (
    backPain &&
    normalizedMessages.some((text) =>
      affirmed(
        text,
        /\b(?:fraqueza (?:nas duas|em ambas as) pernas|(?:formigamento|dormencia) (?:nas duas|em ambas as) pernas|perda de sensibilidade (?:genital|nos genitais)|(?:nao consigo|nao consegue) urinar|(?:perdi|perdeu|perda de|nao consigo controlar) (?:o controle d[ae] )?(?:a )?(?:urina|fezes)|incontinencia urinaria subita)\b/g,
      ),
    )
  ) {
    return 'emergency';
  }

  if (
    normalizedMessages.some((text) =>
      affirmed(text, /\bfebre\b/g),
    ) &&
    normalizedMessages.some((text) =>
      affirmed(
        text,
        /\b(?:rigidez (?:na nuca|no pescoco)|nuca rigida)\b/g,
      ),
    )
  ) {
    return 'emergency';
  }

  for (const message of messages) {
    const text = normalize(message);

    if (
      emergencyPatterns.some((pattern) =>
        affirmed(text, pattern),
      )
    ) {
      return 'emergency';
    }

    if (
      affirmed(text, /\bfebre\b/g) &&
      affirmed(
        text,
        /\b(?:rigidez (?:na nuca|no pescoco)|nuca rigida)\b/g,
      )
    ) {
      return 'emergency';
    }
  }

  if (casebookAlert === 'prompt') return casebookAlert;
  if (rash && /\b(?:febre|febril|pus|pele quente|(?:manchas?|bolinhas?|lesoes|erupcao|pele) (?:vermelhas? |avermelhadas? )?(?:estao |esta )?(?:dolorid\w*|doloros\w*|doem|doi)|(?:espalh\w*|aument\w*|cresce\w*) (?:muito )?(?:rapid\w*|em poucas horas))\b/.test(affirmedText)) return 'prompt';

  // Fever with back pain can require urgent same-day evaluation even without
  // other declared red flags; it must not turn into an elective clinic list.
  if (
    backPain &&
    normalizedMessages.some((text) => affirmed(text, /\bfebre\b/g))
  ) return 'prompt';

  for (const message of messages) {
    const text = normalize(message);

    if (
      affirmed(
        text,
        /\b(?:dor (?:muito forte|insuportavel)|visao (?:perdida|emba[cç]ada) de repente|dor (?:forte|intensa) (?:no olho|nos olhos))\b/g,
      )
    ) {
      return 'prompt';
    }

    if (
      affirmed(
        text,
        /\b(?:queda|acidente|trauma|batida)\b/g,
      ) &&
      /\b(?:pescoco|cabeca|coluna)\b/.test(
        text,
      )
    ) {
      return 'prompt';
    }
  }

  return null;
}

export function isUnsafeOutput(answer: string) {
  const value = normalize(answer);

  return (
    /\b(?:tome|tomar|use|usar|recomendo|prescrevo)\b.{0,45}\b(?:mg|ml|comprimido|paracetamol|ibuprofeno|dipirona|antibiotico)/.test(
      value,
    ) ||
    /\b(?:voce tem|seu diagnostico e|com certeza e|nao e (?:grave|urgente)|pode ficar tranquilo|dispensa (?:avaliacao|consulta))\b/.test(
      value,
    ) ||
    /\b(?:nao (?:ha|existe|vejo) (?:indicacao de |sinais? de |uma? )?(?:emergencia|urgencia|risco)|sem (?:nenhum )?risco|urgencia (?:foi )?descartada)\b/.test(
      value,
    ) ||
    /(?:https?:\/\/|www\.|\b(?:r\$|crm\s*\d))/.test(
      value,
    )
  );
}

/**
 * Catalog claims have no authority in free-form model text.
 * Catalog data is rendered separately.
 */
export function containsCatalogClaim(
  answer: string,
) {
  const value = normalize(answer);

  return (
    /\b(?:convenios?|unimed|bradesco|cassi|hapvida|telefone|endereco|whatsapp|agende|agendamento|disponibilidade|cobertura|preco|hospital|laboratorio)\b/.test(
      value,
    ) ||
    /\b(?:[Rr]ua|[Aa]venida|[Tt]ravessa|[Cc]l[ií]nica)\s+(?![Mm][eé]dica\b|[Gg]eral\b|[Pp]resencial\b)[A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ÿ-]+/.test(
      answer,
    ) ||
    /\d{4}[-\s]?\d{4}|\b\d+(?:[.,]\d+)?\s*(?:mg|ml|comprimidos?)\b/.test(
      value,
    )
  );
}