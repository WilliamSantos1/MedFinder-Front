import type { ComplaintRouting } from './specialty-routing.js';
import type { PatientProfile } from './patient.js';

export function supportedReferralIds(
  routing: ComplaintRouting,
  patient: PatientProfile,
): string[] {
  const topScore = routing.candidates[0]?.score ?? 0;
  const minimum = Math.max(4, topScore - 5);
  const supported = routing.candidates
    .filter((candidate) => candidate.score >= minimum)
    .map((candidate) => candidate.id);

  const broad = patient.ageYears !== null && patient.ageYears < 18
    ? 'pediatria'
    : 'clinica-medica';
  if (!supported.includes(broad)) supported.push(broad);

  if (patient.ageYears === null || patient.ageYears >= 18) {
    return supported.filter((id) => id !== 'pediatria');
  }
  return supported;
}

export function isSupportedReferral(
  specialtyId: string,
  routing: ComplaintRouting,
  patient: PatientProfile,
): boolean {
  return supportedReferralIds(routing, patient).includes(specialtyId);
}

export function modelCandidateIds(
  routing: ComplaintRouting,
  patient: PatientProfile,
): string[] | null {
  if (!routing.candidates.length) return null;
  return supportedReferralIds(routing, patient);
}
