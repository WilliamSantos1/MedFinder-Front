import { visibleSkinChanges, skinFocus } from './skin-presentation.js';
import { positiveEvidenceText } from './negated-evidence.js';
import { normalize } from './text.js';

// Optional wording anchors, never a routing or diagnostic signal. Only use a
// literal phrase from the active evidence. A body region on its own is not pain.
const phrases = [
  'a dor de cabeça',
  'a dor na cabeça',
  'a dor no joelho',
  'a dor no pescoço',
  'a dor ao urinar',
  'a ardência ao urinar',
  'a ardência para urinar',
  'as palpitações',
  'o zumbido',
  'a dor nas costas',
  'a dor lombar',
  'a dor na coluna',
  'a dor no ombro',
  'a dor no quadril',
  'a dor no pé',
  'a dor na perna',
  'a dor no braço',
  'a dor no tornozelo',
  'a dor de garganta',
  'a dor de ouvido',
  'a dor no ouvido',
  'a dor no olho',
  'a dor abdominal',
  'a dor de barriga',
  'a dor de estômago',
  'a dor no estômago',
  'a ardência no olho',
  'a ardência nos olhos',
  'o olho vermelho',
  'a coceira na pele',
  'a coceira no ouvido',
  'as manchas na pele',
  'a queda de cabelo',
  'a congestão nasal',
  'o nariz entupido',
  'a coriza',
  'a tosse',
  'a febre',
  'a coceira',
  'a azia',
  'o refluxo',
  'a diarreia',
  'a tontura',
  'o cansaço',
].map((phrase) => ({
  phrase,
  pattern: new RegExp('\\b' + normalize(phrase).split(' ').slice(1).join(' ') + '\\b'),
}));

export function reportedConcern(activeEvidence: string): string | undefined {
  const report = positiveEvidenceText(activeEvidence);
  if (
    /\b(?:nao (?:e|era|foi|tenho mais|tem mais|sinto mais)|deixei de|passou|sumiu|corrigindo|enganei|engano|desapareceu|melhorou|resolveu)\b/.test(
      report,
    )
  )
    return;
  if (visibleSkinChanges(report)) return skinFocus(report);
  // Equivalent word order, with an explicit present-tense symptom.
  // The anatomical noun by itself is insufficient.
  const pain = report.match(
    /\b(joelho|ombro|pescoco|quadril|tornozelo|braco|pe|ouvido|olho) (?:doi|esta doendo)\b/,
  );
  if (pain) {
    const phrase = phrases.find((item) => normalize(item.phrase) === 'a dor no ' + pain[1]);
    if (phrase) return phrase.phrase;
  }
  let first = Infinity;
  let focus: string | undefined;
  for (const { phrase, pattern } of phrases) {
    const at = report.search(pattern);
    if (at >= 0 && at < first) {
      focus = phrase;
      first = at;
    }
  }
  return focus;
}
