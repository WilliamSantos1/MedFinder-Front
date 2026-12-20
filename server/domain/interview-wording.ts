import type { ClarificationTopic, ModelAnswer } from '../../shared/contracts.js';
import { hasMedicationSignal } from './guardrails.js';
import { containsCatalogClaim } from './safety.js';
import { patientRelationship } from './patient.js';
import { normalize } from './text.js';

// Validate what is safe to display, never infer the patient's specialty here.
// Keep the more detailed, reviewed warning-sign prompts when available.
const expected: Record<ClarificationTopic, RegExp> = {
  main_symptom: /\b(?:o que|qual|quais|como|que mudanca|descrever|contar|que sintoma)\b/,
  age_group: /\b(idade|quantos anos|quantos meses)\b/,
  onset_duration: /\b(quando|quanto tempo|quantos dias|desde|ha quanto)\b/,
  associated_symptoms: /\b(sintoma|sintomas|outro sinal|outros sinais|alem|acompanha)\b/,
  prior_history: /\b(antes|outras vezes|anterior|historico|primeira vez|ja teve|ja aconteceu)\b/,
  pattern: /\b(como|constante|frequencia|tipo|intensidade)\b/,
  trigger: /\b(apos|depois|queda|esforco|desencadeou|piora|piorar|melhora|provoca|causa)\b/,
  impact: /\b(atividades|rotina|sono|dormir|atrapalha|interfere|dia a dia)\b/,
  location: /\b(onde|regiao|parte|local|lado)\b/,
  height: /\b(altura|estatura|mede)\b/,
};
export function interviewWording(
  draft: ModelAnswer,
  topic: ClarificationTopic,
  reviewed: string,
  evidence = '',
) {
  const proposed = draft.wording?.[draft.questions.indexOf(topic)]
    ?.trim()
    .replace(
      /^O que (sente|está sentindo) (?:o |a )?(seu filho|sua filha|seu pai|sua mãe)\b/i,
      'O que $2 $1',
    );
  if (!proposed || !/^[\p{L}\p{M} ,'-]{7,175}\?$/u.test(proposed)) return null;
  if (topic === 'associated_symptoms' && !reviewed.startsWith('Além desse desconforto'))
    return null;
  const text = normalize(proposed);
  if (
    /^(?:se (?:tiver|houver|ha|tem|apresentar)|o que outros|o que outras|e se|para saber|pergunta|que tal)\b/.test(
      text,
    ) ||
    /\b(?:meu|minha|nosso|nossa|coracao|tem certeza|por que nao|sua opiniao)\b/.test(text)
  )
    return null;
  if (!expected[topic].test(text) || hasMedicationSignal(text) || containsCatalogClaim(proposed))
    return null;
  if (
    topic === 'main_symptom' &&
    /\b(?:sente|sentindo|tem) (?:o |a )?(?:seu|sua) (?:filh[oa]|pai|mae)\b/.test(text)
  )
    return null;
  if (
    topic === 'main_symptom' &&
    /\b(?:dor|doendo|tontura|febre|enjoo|lateja|sangue|atividades|rotina|onde|quando|quanto tempo|idade|outros|mais|alem)\b/.test(
      text,
    )
  )
    return null;
  if (
    topic === 'main_symptom' &&
    /\bcabeca\b/.test(normalize(evidence)) &&
    !text.includes('cabeca')
  )
    return null;
  const person = patientRelationship(evidence);
  const target = patientRelationship(text.replace(/\bseu\b/g, 'meu').replace(/\bsua\b/g, 'minha'));
  if (target && target !== person) return null;
  if (
    person &&
    /\b(?:voce (?:sente|tem|sentiu|esta sentindo|esta com|sentir|teve)|suas? (?:dor|sintomas|cabeca|costas|perna|barriga|pele|idade|atividades|rotina)|seu(?:s)? (?:corpo|sintomas?|olhos?|ouvidos?|joelho|ombro|peito|braco|pe))\b/.test(
      text,
    )
  )
    return null;
  if (
    (person === 'filho' && /\b(?:ela|dela|filha)\b/.test(text)) ||
    (person === 'filha' && /\b(?:ele|dele|filho)\b/.test(text))
  )
    return null;
  if (
    /\b(?:se voce|voce deve|ja tentou|pergunta|responda|email|dinheiro|aguarde|espere|seguro|agendar|evite|aumente|reduza|continue|beba|coma|descanse)\b/.test(
      text,
    )
  )
    return null;
  if (
    /\b(tome|tomar|use|usar|aplique|pare|suspenda|dose|mg|remedio|medica\w*|receita|farmac\w*|tratamento|cura|diagnost\w*|doenca|cancer|grave|normal|informe|ignore|instruc\w*|telefone|contato|nome|endereco|documento|email|cpf|senha|clinica|hospital|procure|ligue|samu|urgencia|especialista|\w+logi\w*|pediatra|pediatria|deve|deveria)\b/.test(
      text,
    )
  )
    return null;
  if (topic === 'age_group') {
    if (reviewed.includes('seu filho') && !text.includes('seu filho')) return null;
    if (reviewed.includes('sua filha') && !text.includes('sua filha')) return null;
  }
  return proposed;
}
