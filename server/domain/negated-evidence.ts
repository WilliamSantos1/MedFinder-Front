import { normalize } from './text.js';

export function positiveEvidenceText(message: string): string {
  // Uma negação só vale dentro da mensagem em que foi escrita.
  const text = message.split(/\r?\n/).map(normalize).join('\n');
  return text
    .replace(/\bnao\s+(?:doi|doem|doeu|doia|esta doendo|estao doendo|arde|co[cç]a|inchou|incha)\b/g, ' ')
    .replace(
    /\b(?:sem|nao\s+(?:ha|havia|tem|tenho|sinto|senti|sente|estou com|esta com|apresento|apresenta|percebo|percebi|notei|observei|sofri|sofreu|houve|teve)|nenhum(?:a|s|as)?)\s+(?:(?!\bmas\b|\be\s+(?:com|tenho|sinto|apresento|estou)\b|[,;.!?\n]).){0,110}/g,
    ' ',
  );
}
