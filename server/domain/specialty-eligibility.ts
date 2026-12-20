import type { PatientProfile } from './patient.js';

const pediatricAreas = new Set(['pediatria', 'cirurgia-pediatrica']);

export function eligibleSpecialty(id: string, patient: PatientProfile) {
  return (
    !pediatricAreas.has(id) ||
    (patient.ageYears !== null && patient.ageYears < 18 && !patient.adultReported)
  );
}
