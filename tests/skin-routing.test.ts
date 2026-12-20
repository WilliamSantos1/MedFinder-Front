import { expect, it } from 'vitest';
import { matchClinicalCases } from '../server/domain/clinical-casebook.js';
import { positiveEvidenceText } from '../server/domain/negated-evidence.js';
import { patientProfile } from '../server/domain/patient.js';
import { detectUrgency } from '../server/domain/safety.js';
import { visibleSkinChanges } from '../server/domain/skin-presentation.js';
import { routeComplaint } from '../server/domain/specialty-routing.js';
import {
  currentReferralEvidence,
  symptomLedgerFromMessages,
} from '../server/domain/symptom-ledger.js';

it.each([
  ['Manchas e bolinhas vermelhas na pele do pescoço e inchaço há 2 semanas', false],
  ['Caroço e inchaço no pescoço há duas semanas', true],
  ['Um nódulo duro debaixo da pele do pescoço há meses', true],
])('distingue inchaço cutâneo de relato de massa cervical em %s', (text, persistent) => {
  const matches = matchClinicalCases(text, patientProfile([text]));
  expect(matches.some((s) => s.id === 'neck-mass-persistent')).toBe(persistent);
});
it.each([
  'Vejo manchas na visão',
  'Tenho uma bolinha dentro da boca',
  'Estou com inchaço no pescoço',
  'Meu olho está vermelho e coçando',
  'Tenho dor no joelho após treino, sem manchas vermelhas nem bolinhas na pele',
  'Um caroço embaixo da pele do pescoço, há semanas',
])('evita concluir pela pele apenas por palavras soltas em %s', (message) => {
  expect(visibleSkinChanges(positiveEvidenceText(message))).toBe(false);
});
it('não usa as manchas e bolinhas que já desapareceram na escolha da área atual', () => {
  const messages = [
    'Manchas e bolinhas vermelhas na pele do braço',
    'As manchas e bolinhas sumiram. Agora só dor no ombro após carregar peso ontem, sem outros sintomas.',
  ];
  const evidence = currentReferralEvidence(messages, symptomLedgerFromMessages(messages));
  expect(visibleSkinChanges(positiveEvidenceText(evidence))).toBe(false);
  expect(routeComplaint(messages, patientProfile(messages), evidence).candidates[0].id).toBe(
    'ortopedia',
  );
});
it.each([
  ['Manchas vermelhas no pescoço e inchaço nos lábios', 'emergency'],
  ['Manchas na pele e inchaço, não consigo engolir', 'emergency'],
  ['Manchas vermelhas dolorosas na pele do pescoço', 'prompt'],
  ['Estou com manchas na pele e febre', 'prompt'],
  ['Tenho manchas no braço, sem febre e sem dificuldade para engolir', null],
  ['Manchas e bolinhas na pele, não estou com febre e não tenho dificuldade para respirar', null],
])('verifica urgência sem confundir negativas em %s', (message, expected) => {
  expect(detectUrgency([message])).toBe(expected);
});
