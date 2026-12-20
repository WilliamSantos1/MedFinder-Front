import type { RoutingCandidate } from './specialty-routing.js';
import type { PatientProfile } from './patient.js';
import { normalize } from './text.js';

// O agrupamento usa referências do CDC. A ordem das especialidades é uma regra do projeto.
export function rankWholePresentation(
  input: RoutingCandidate[],
  evidence: string,
  patient: PatientProfile,
): RoutingCandidate[] {
  const text = normalize(evidence);
  const upperAirway = /\b(?:coriza|nariz|congestao nasal|rinite|espirros?|garganta|rouquidao|tosse|tossindo)\b/.test(text);
  const systemic = /\b(?:febre|febril|calafrios|indisposicao|mal estar|cansaco|fadiga)\b/.test(text);
  const mildEye = /\b(?:ardencia|ardor|irritacao|olhos? ardendo|cocando|coceira)\b/.test(text) &&
    /\b(?:olhos?|ocular|vista)\b/.test(text);
  const worryingEye = /\b(?:perda de visao|visao emba[cç]ada|visao turva|fotofobia|dor (?:muito )?(?:forte|intensa) (?:no|nos) olhos?|dor ocular intensa|vermelhidao intensa)\b/.test(text);

  if (!upperAirway || !systemic || worryingEye) return input;

  const adjusted = new Map(input.map((candidate) => [candidate.id, { ...candidate }]));
  const broad = patient.ageYears !== null && patient.ageYears < 18 ? 'pediatria' : 'clinica-medica';
  const highest = Math.max(0, ...input.map((candidate) => candidate.score));
  const broadScore = Math.max(13, highest + 2);
  const broadCurrent = adjusted.get(broad);
  adjusted.set(broad, {
    id: broad,
    score: broadScore,
    reason: [broadCurrent?.reason, 'avaliação inicial de sintomas gerais e respiratórios em conjunto'].filter(Boolean).join(', '),
  });

  const ent = adjusted.get('otorrinolaringologia');
  adjusted.set('otorrinolaringologia', {
    id: 'otorrinolaringologia',
    score: Math.max(ent?.score ?? 0, broadScore - 3),
    reason: [ent?.reason, 'predomínio de manifestações nas vias aéreas superiores'].filter(Boolean).join(', '),
  });

  if (mildEye) {
    const eye = adjusted.get('oftalmologia');
    if (eye) adjusted.set('oftalmologia', {
      ...eye,
      score: Math.min(eye.score, Math.max(1, broadScore - 7)),
      reason: `${eye.reason}, desconforto ocular leve em quadro com sintomas respiratórios gerais`,
    });
  }

  return [...adjusted.values()].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}
