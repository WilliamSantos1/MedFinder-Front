import { asksReportedAge, asksRecap, appQuestion } from '../../../shared/dialogue';
/**
 * Chat-originated insurance filters belong to a clinical conversation.
 * Manually selected filters remain global until the user changes them.
 * This small client helper only detects clearly stated patient changes;
 * the backend still owns actual clinical episode segmentation.
 */
function simple(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function subject(message: string): string | null {
  if (asksReportedAge(message) || asksRecap(message) || appQuestion(message)) return null;
  const text = simple(message);
  // Replies about the caregiver, absence of symptoms or the plan are not
  // sufficient evidence of a patient change during an interview.
  if (
    /^(?:eu )?(?:tenho|estou com) (?:\d{1,3}|[a-z]+(?: e [a-z]+)?) anos?[. !]*$/.test(text) ||
    (/\bnao (?:tenho|sinto)\b/.test(text) && !/\b(?:agora sou eu|eu estou com)\b/.test(text)) ||
    /^(?:eu )?tenho (?:o |a )?(?:plano|convenio|unimed|cafaz)\b/.test(text)
  )
    return null;
  const match = text.match(
    /\b(?:meu|minha|nosso|nossa)\s+(?:outr[oa]\s+)?(filh[oa]|pai|mae|avo|espos[ao]|marido|irma[oa]|companheir[oa]|net[oa]|amig[oa]|professor(?:a)?|colega|vizinh[oa]|chefe)\b/,
  );
  if (match) return match[1];
  if (/\b(?:agora sou eu|agora comigo|(?:eu\s+)?(?:estou|tenho|sinto))\b/.test(text)) return 'self';
  return null;
}

export function clearlyChangedPatient(message: string, earlier: string[]): boolean {
  if (asksReportedAge(message) || asksRecap(message)) return false;
  if (
    /\b(?:outr[oa] (?:paciente|pessoa|filh[oa]|net[oa]|sobrinh[oa]|irma[oa]))\b/.test(
      simple(message),
    )
  )
    return true;
  const next = subject(message);
  if (!next) return false;
  const last = [...earlier]
    .reverse()
    .map(subject)
    .find((item) => item !== null);
  // A prior catalog-only conversation has no patient subject. A subsequent
  // explicit patient statement starts a fresh clinical context as well.
  if (last) return last !== next;
  return (
    earlier.length > 0 &&
    (next !== 'self' ||
      earlier.every((entry) =>
        /\b(?:clinicas?|convenios?|planos?|unidades?)\b/.test(simple(entry)),
      ))
  );
}
