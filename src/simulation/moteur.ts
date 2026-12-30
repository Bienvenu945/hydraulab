/** Moteur pur (unités SI), sans dépendance à l'interface. Circuit fixe, centre fermé. */
export const VERSION_MOTEUR = '0.1.0';

export interface Entrees {
  diametrePiston: number; // m
  diametreTige: number; // m
  debitTheorique: number; // m³/s
  pressionLimiteur: number; // Pa
  charge: number; // N, opposée au mouvement
  sens: 'sortie' | 'rentree';
  enButee?: boolean;
  kPompe?: number; // m³/(s·Pa)
  kPiston?: number; // m³/(s·Pa)
}

export interface Resultat {
  etat: 'mouvement' | 'bloque' | 'butee';
  pression: number; // Pa
  vitesse: number; // m/s
  debitPompe: number; // m³/s
  debitFuite: number;
  debitRetour: number;
  debitLimiteur: number;
  puissanceUtile: number; // W
  hypotheses: string[];
  version: string;
}

export type Simulation = { ok: true; resultat: Resultat } | { ok: false; raisons: string[] };

export const surfacePiston = (D: number) => (Math.PI * D * D) / 4;
export const surfaceAnnulaire = (D: number, d: number) => (Math.PI * (D * D - d * d)) / 4;

const HYPOTHESES = [
  'Fluide incompressible, régime établi, température constante',
  'Pertes de charge et frottements négligés, retour à pression nulle',
  'Fuites linéaires : approximation pédagogique',
];

function refus(e: Entrees): string[] {
  const r: string[] = [];
  const positif = (v: number) => Number.isFinite(v) && v > 0;
  const nonNegatif = (v: number) => Number.isFinite(v) && v >= 0;
  if (!positif(e.diametrePiston)) r.push('Le diamètre du piston doit être positif.');
  if (!positif(e.diametreTige) || e.diametreTige >= e.diametrePiston)
    r.push('La tige doit être positive et plus petite que le piston.');
  if (!nonNegatif(e.debitTheorique)) r.push('Le débit ne peut pas être négatif.');
  if (!positif(e.pressionLimiteur)) r.push('Le réglage du limiteur doit être positif.');
  if (!nonNegatif(e.charge)) r.push('La charge ne peut pas être négative.');
  if (!nonNegatif(e.kPompe ?? 0) || !nonNegatif(e.kPiston ?? 0))
    r.push('Les coefficients de fuite ne peuvent pas être négatifs.');
  return r;
}

export function simuler(e: Entrees): Simulation {
  const raisons = refus(e);
  if (raisons.length > 0) return { ok: false, raisons };

  const kp = e.kPompe ?? 0;
  const kc = e.kPiston ?? 0;
  const S1 = surfacePiston(e.diametrePiston);
  const S2 = surfaceAnnulaire(e.diametrePiston, e.diametreTige);
  const [alim, autre] = e.sens === 'sortie' ? [S1, S2] : [S2, S1];

  const pompe = (p: number) => Math.max(0, e.debitTheorique - kp * p);
  // Pression que les fuites seules permettent d'atteindre.
  const pFuites = kp + kc > 0 ? e.debitTheorique / (kp + kc) : Infinity;
  const pRequise = e.charge / alim;
  const peutBouger =
    !e.enButee && e.debitTheorique > 0 && pRequise < e.pressionLimiteur && pRequise < pFuites;

  let etat: Resultat['etat'] = 'mouvement';
  let pression = pRequise;
  if (!peutBouger) {
    etat = e.enButee ? 'butee' : 'bloque';
    pression = e.debitTheorique > 0 ? Math.min(e.pressionLimiteur, pFuites) : 0;
  }

  const debitPompe = pompe(pression);
  const debitFuite = kc * pression;
  const vitesse = peutBouger ? (debitPompe - debitFuite) / alim : 0;
  const debitLimiteur = peutBouger ? 0 : Math.max(0, debitPompe - debitFuite);

  return {
    ok: true,
    resultat: {
      etat,
      pression,
      vitesse,
      debitPompe,
      debitFuite,
      debitRetour: vitesse * autre + debitFuite,
      debitLimiteur,
      puissanceUtile: e.charge * vitesse,
      hypotheses: HYPOTHESES,
      version: VERSION_MOTEUR,
    },
  };
}
