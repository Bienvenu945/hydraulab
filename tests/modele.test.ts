import { expect, test } from 'vitest';
import { exporter, importer, refusLiaison, supprimer, type Projet } from '../src/circuit/modele';

const projet: Projet = {
  schemaVersion: 1, nom: 'Essai',
  composants: [
    { id: 'p1', type: 'pompe', x: 0, y: 0, rotation: 0, parametres: {} },
    { id: 'd1', type: 'distributeur', x: 100, y: 0, rotation: 90, parametres: {} },
  ],
  liaisons: [{ id: 'l1', de: { composant: 'p1', port: 'S' }, vers: { composant: 'd1', port: 'P' } }],
};

test('un projet exporté se recharge à l’identique', () => {
  expect(importer(exporter(projet))).toEqual({ ok: true, projet });
});
test('un port n’accepte qu’une liaison', () => {
  expect(refusLiaison(projet, { composant: 'p1', port: 'S' }, { composant: 'd1', port: 'A' })).toContain('déjà relié');
});
test('supprimer un composant retire ses liaisons', () => {
  expect(supprimer(projet, 'p1').liaisons).toEqual([]);
});
test.each(['{', '{"schemaVersion":9}', '{"schemaVersion":1,"nom":"x","composants":[{"id":"a","type":"toString"}],"liaisons":[]}'])(
  'refuse %s sans planter', (texte) => { expect(importer(texte).ok).toBe(false); });
