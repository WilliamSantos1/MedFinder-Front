import type { ClarificationTopic } from '../../shared/contracts.js';
import type { PatientProfile } from './patient.js';
import type { ComplaintRouting } from './specialty-routing.js';
import { broadFallbackId } from './specialty-routing.js';
import { isSupportedReferral } from './referral-validation.js';

/** Same evidence for the prompt shortlist and the final choice. Scores rank
 * candidates, they are not probabilities. Never resolve a tie by list order. */
export function preferredSpecialtyId(routing: ComplaintRouting, patient: PatientProfile) {
  const [first, second] = routing.candidates;
  if (
    !first ||
    !routing.healthComplaint ||
    routing.needsClarification ||
    ['clinica-medica', 'pediatria'].includes(first.id) ||
    !isSupportedReferral(first.id, routing, patient)
  )
    return null;

  const rival = routing.candidates.slice(1).find(({ id }) => id !== 'clinica-medica');
  const clearCase =
    first.score >= 23 &&
    first.score > (second?.score ?? 0) &&
    first.score - (rival?.score ?? 0) >= 2;
  return routing.confidence === 'high' || clearCase ? first.id : null;
}

export function hasDiscriminatingDetails(
  routing: ComplaintRouting,
  answered: ReadonlySet<ClarificationTopic>,
) {
  // A combination can be sufficient despite an uncertain cause or start date.
  return (
    (routing.candidates[0]?.score ?? 0) >= 23 ||
    ((answered.has('onset_duration') || answered.has('trigger')) &&
      (answered.has('associated_symptoms') ||
        answered.has('pattern') ||
        answered.has('impact') ||
        (answered.has('trigger') && answered.has('onset_duration'))))
  );
}

export function selectEvidenceBackedReferral(
  routing: ComplaintRouting,
  patient: PatientProfile,
  modelChoice: string | null,
  answered: ReadonlySet<ClarificationTopic>,
  incompleteAtLimit = false,
): { specialtyId: string; decision: 'model' | 'evidence' | 'broad' } {
  const broad = broadFallbackId(patient);
  const selected =
    modelChoice && isSupportedReferral(modelChoice, routing, patient) ? modelChoice : null;
  const preferred = preferredSpecialtyId(routing, patient);
  const sufficient = !incompleteAtLimit || hasDiscriminatingDetails(routing, answered);
  if (
    preferred &&
    sufficient &&
    (!selected || selected === broad || selected === 'clinica-medica')
  ) {
    return { specialtyId: preferred, decision: 'evidence' };
  }
  if (selected && sufficient) return { specialtyId: selected, decision: 'model' };
  return { specialtyId: broad, decision: 'broad' };
}
