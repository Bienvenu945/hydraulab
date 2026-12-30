import { expect, test } from 'vitest';
import { SCENARIOS, mesurer, noter } from '../src/scenarios';

const [s01, s02, s03] = SCENARIOS;

test('S01 : pression plafonnée à 50 bar', () => {
  expect(mesurer(s01, 'pression')).toBe('50 bar');
});
test('S02 et S03 : même vitesse, débits différents', () => {
  expect([mesurer(s02, 'vitesse'), mesurer(s03, 'vitesse')]).toEqual(['48.1 mm/s', '48.1 mm/s']);
  expect([mesurer(s02, 'pompe'), mesurer(s03, 'pompe')]).toEqual(['9.0 L/min', '12.0 L/min']);
});
test('un diagnostic juste, prouvé et économe vaut 100', () => {
  const r = { cause: 'Pompe usée', preuves: ['pompe' as const], faites: ['vitesse' as const, 'pompe' as const], verification: true, oubliSecurite: false };
  expect(noter(s02, r).total).toBe(100);
  expect(noter(s02, { ...r, oubliSecurite: true }).total).toBe(0);
});
