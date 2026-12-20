import { asksRecap, asksReportedAge } from '../../shared/dialogue.js';
import type { Episode } from '../../shared/contracts.js';
import {
  explicitDifferentPerson,
  explicitPatientSubject,
  patientRelationship,
  type PatientProfile,
} from './patient.js';
import { normalize, redactIdentifiers } from './text.js';

// Keep the initial complaint and the first interview even after many follow-ups.
// The rest is a sliding window. No server cache, session identifier or disk storage.
export function rememberEpisode(
  messages: string[],
  patient: PatientProfile,
  specialtyId: string | null,
): Episode {
  const retained =
    messages.length > 10 ? [...messages.slice(0, 4), ...messages.slice(-6)] : messages;
  return {
    messages: retained.map((message) => redactIdentifiers(message).slice(0, 2000).trim()),
    ageYears: patient.ageYears,
    adultReported: patient.adultReported,
    specialtyId,
  };
}

// Quote reports as reports. Do not generate clinical facts or treat a recap
// request as an answer to the last question.
export function recallEpisode(message: string, episode?: Episode) {
  const text = normalize(message).replace(/[?!. ]+$/, '');
  const age = asksReportedAge(message);
  if (!age && !asksRecap(message)) return null;
  if (!episode)
    return age
      ? 'Ainda não tenho a idade dessa pessoa nesta conversa.'
      : 'Ainda não recebi um relato nesta conversa. Qual é a queixa principal?';
  const years = episode.ageYears;
  const relative = episode.messages.map(patientRelationship).find(Boolean);
  const actualSubject = episode.messages.map(explicitPatientSubject).find(Boolean);
  const target = explicitPatientSubject(message);
  const aboutSelf = /\b(?:minha idade|eu tenho|tenho eu|(?:anos?|meses|idade) tenho)\b/.test(text);
  if (
    explicitDifferentPerson(message) ||
    (relative && aboutSelf) ||
    (target && target !== actualSubject && (target !== 'self' || aboutSelf)) ||
    (age && !relative && /\b(?:dele|dela|ele|ela)\b/.test(text) && actualSubject === 'self') ||
    (age &&
      ((relative === 'filho' && /\b(?:dela|ela)\b/.test(text)) ||
        (relative === 'filha' && /\b(?:dele|ele)\b/.test(text))))
  )
    return 'Não tenho essa informação sobre essa pessoa neste atendimento.';
  const subject = relative === 'filho' ? 'seu filho' : relative === 'filha' ? 'sua filha' : null;
  const reportedAge =
    years === null
      ? episode.adultReported
        ? 'Você disse que é uma pessoa adulta, mas ainda não informou a idade exata.'
        : 'Você ainda não me contou a idade' +
          (subject ? (relative === 'filha' ? ' da ' : ' do ') + subject : '') +
          '.'
      : subject
        ? 'Você me contou que ' + subject + ' tem ' + formatAge(years) + '.'
        : 'Você informou ' + formatAge(years) + ' de idade.';
  if (age) return reportedAge;
  const [opening, ...rest] = episode.messages;
  const excerpt = (entry: string) =>
    '“' + redactIdentifiers(entry).slice(0, 220) + (entry.length > 220 ? '…' : '') + '”';
  const details = rest.filter(
    (entry) =>
      !/^(?:(?:ele |ela )?tem )?\d+(?: anos?| (?:mes(?:es)?|dias?) de idade)?[.! ]*$/.test(
        normalize(entry),
      ),
  );
  return [
    'Relato inicial',
    excerpt(opening),
    reportedAge,
    ...(details.length ? ['Informações que você acrescentou', ...details.map(excerpt)] : []),
  ].join('\n');
}

export function formatAge(years: number) {
  if (Number.isInteger(years) && years > 0) return years + (years === 1 ? ' ano' : ' anos');
  const months = years * 12;
  if (Number.isInteger(months) && months > 0) return months + (months === 1 ? ' mês' : ' meses');
  const days = Math.round(years * 365);
  return days + (days === 1 ? ' dia' : ' dias');
}
