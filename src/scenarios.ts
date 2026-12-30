import { simuler, type Entrees } from './simulation/moteur';
import { barEnPa, lMinEnM3s, m3sEnLMin, paEnBar } from './simulation/unites';

const SAIN: Entrees = {
  diametrePiston: 0.063, diametreTige: 0.036, debitTheorique: lMinEnM3s(12),
  pressionLimiteur: barEnPa(160), charge: 20000, sens: 'sortie',
};
const k = lMinEnM3s(0.04676) / barEnPa(1);

export const CAUSES = ['Pompe usée', 'Fuite au piston', 'Limiteur mal réglé', 'Distributeur défaillant', 'Charge excessive'];

export const MESURES = [
  { id: 'vitesse', nom: 'Vitesse de sortie (chronomètre)', cout: 1, pose: false },
  { id: 'pression', nom: 'Pression, commande en sortie', cout: 3, pose: true },
  { id: 'pompe', nom: 'Débit pompe, commande en sortie', cout: 5, pose: true },
  { id: 'pompeButee', nom: 'Débit pompe, en butée', cout: 5, pose: true },
  { id: 'retour', nom: 'Débit au retour B, commande en sortie', cout: 5, pose: true },
  { id: 'retourButee', nom: 'Débit au retour B, en butée', cout: 5, pose: true },
] as const;
export type IdMesure = (typeof MESURES)[number]['id'];

export const SCENARIOS = [
  { id: 'S01', plainte: 'Le vérin ne bouge pas en charge.', cause: CAUSES[2], cles: ['pression'], budget: 6,
    panne: { pressionLimiteur: barEnPa(50) },
    explication: 'Le limiteur ouvre à 50 bar, alors que la charge demande environ 64 bar.' },
  { id: 'S02', plainte: 'Le vérin sort trop lentement.', cause: CAUSES[0], cles: ['pompe', 'pompeButee'], budget: 11,
    panne: { kPompe: k },
    explication: 'La pompe perd du débit quand la pression monte. Seul un débit permet de le voir.' },
  { id: 'S03', plainte: 'Le vérin met trop de temps à sortir.', cause: CAUSES[1], cles: ['retour', 'retourButee'], budget: 11,
    panne: { kPiston: k },
    explication: 'L’huile passe d’une chambre à l’autre et ressort par le retour B.' },
] as const;
export type Scenario = (typeof SCENARIOS)[number];

export function mesurer(s: Scenario | null, id: IdMesure): string {
  const enButee = id === 'pompeButee' || id === 'retourButee';
  const entrees = { ...SAIN, ...s?.panne };
  const course = simuler(entrees);
  const sim = simuler({ ...entrees, enButee });
  if (!course.ok || !sim.ok) return 'Mesure impossible';
  if (enButee && course.resultat.etat === 'bloque') return 'Impossible : le vérin n’atteint pas la butée';
  const r = sim.resultat;
  if (id === 'vitesse') return `${(r.vitesse * 1000).toFixed(1)} mm/s`;
  if (id === 'pression') return `${paEnBar(r.pression).toFixed(0)} bar`;
  const q = id.startsWith('pompe') ? r.debitPompe : r.debitRetour;
  return `${m3sEnLMin(q).toFixed(1)} L/min`;
}

export interface Reponse {
  cause: string; preuves: IdMesure[]; faites: IdMesure[]; verification: boolean; oubliSecurite: boolean;
}

/** Barème proposé (§35), à faire valider par un formateur. */
export function noter(s: Scenario, r: Reponse) {
  const juste = r.cause === s.cause;
  const cout = r.faites.reduce((t, id) => t + MESURES.find((m) => m.id === id)!.cout, 0);
  const lignes = {
    cause: juste ? 40 : 0,
    justification: juste && r.preuves.some((p) => (s.cles as readonly string[]).includes(p)) ? 30 : 0,
    economie: !juste ? 0 : cout <= s.budget ? 20 : 10,
    verification: r.verification ? 10 : 0,
  };
  const total = r.oubliSecurite ? 0 : lignes.cause + lignes.justification + lignes.economie + lignes.verification;
  return { ...lignes, cout, total, elimine: r.oubliSecurite };
}
