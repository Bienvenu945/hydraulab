import { describe, expect, test } from 'vitest';
import { simuler, surfaceAnnulaire, surfacePiston, type Entrees } from '../src/simulation/moteur';
import { barEnPa, lMinEnM3s, m3sEnLMin, paEnBar } from '../src/simulation/unites';

const base: Entrees = {
  diametrePiston: 0.063, diametreTige: 0.036, debitTheorique: lMinEnM3s(12),
  pressionLimiteur: barEnPa(160), charge: 20000, sens: 'sortie',
};
const k = lMinEnM3s(0.04676) / barEnPa(1);

function mesures(e: Partial<Entrees>) {
  const s = simuler({ ...base, ...e });
  if (!s.ok) throw new Error(s.raisons.join(' '));
  const r = s.resultat;
  return {
    etat: r.etat, bar: paEnBar(r.pression), mms: r.vitesse * 1000,
    pompe: m3sEnLMin(r.debitPompe), retour: m3sEnLMin(r.debitRetour), kW: r.puissanceUtile / 1000,
  };
}
// Valeurs écrites en clair, tolérance d'une unité sur la dernière décimale (§26).
const proche = (v: number, attendu: number, pas = 0.1) =>
  expect(Math.abs(v - attendu)).toBeLessThanOrEqual(pas);

describe('cas de référence §26', () => {
  test('surfaces du vérin', () => {
    proche(surfacePiston(0.063) * 1e6, 3117.2);
    proche(surfaceAnnulaire(0.063, 0.036) * 1e6, 2099.4);
  });
  test('sortie sous 20 kN', () => {
    const m = mesures({});
    proche(m.bar, 64.2); proche(m.mms, 64.2); proche(m.kW, 1.28, 0.01);
  });
  test('rentrée sous 5 kN', () => {
    const m = mesures({ sens: 'rentree', charge: 5000 });
    proche(m.bar, 23.8); proche(m.mms, 95.3); proche(m.kW, 0.48, 0.01);
  });
  test('au-delà de 49,9 kN le vérin reste immobile', () => {
    expect(mesures({ charge: 49800 }).etat).toBe('mouvement');
    expect(mesures({ charge: 50000 })).toMatchObject({ etat: 'bloque', mms: 0 });
  });
});

describe('cas discriminant §32', () => {
  test('pompe usée', () => {
    const course = mesures({ kPompe: k });
    proche(course.mms, 48.1); proche(course.pompe, 9);
    const butee = mesures({ kPompe: k, enButee: true });
    proche(butee.pompe, 4.52, 0.01); proche(butee.retour, 0);
  });
  test('piston fuyard', () => {
    const course = mesures({ kPiston: k });
    proche(course.mms, 48.1); proche(course.pompe, 12);
    const butee = mesures({ kPiston: k, enButee: true });
    proche(butee.pompe, 12); proche(butee.retour, 7.48, 0.01);
  });
});

describe('limites et refus', () => {
  test('limiteur à 50 bar : bloqué sous 20 kN (S01)', () => {
    expect(mesures({ pressionLimiteur: barEnPa(50) })).toMatchObject({ etat: 'bloque', mms: 0 });
  });
  test('débit nul : ni pression ni mouvement', () => {
    expect(mesures({ debitTheorique: 0 })).toMatchObject({ bar: 0, mms: 0 });
  });
  test.each([
    { diametreTige: 0.063 }, { debitTheorique: -1 }, { charge: NaN }, { pressionLimiteur: 0 },
  ])('refuse %o', (e) => {
    expect(simuler({ ...base, ...e }).ok).toBe(false);
  });
});
