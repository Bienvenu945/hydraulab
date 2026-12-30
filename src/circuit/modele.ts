/** Modèle de circuit indépendant de l'interface (§5 et §7). */
export const PORTS = {
  pompe: ['S', 'R'],
  reservoir: ['aspiration', 'retour1', 'retour2'],
  limiteur: ['P', 'T'],
  distributeur: ['P', 'T', 'A', 'B'],
  verin: ['A', 'B'],
  manometre: ['M'],
  jonction: ['1', '2', '3', '4'],
} as const;
export type TypeComposant = keyof typeof PORTS;

export interface Composant {
  id: string; type: TypeComposant; x: number; y: number; rotation: 0 | 90 | 180 | 270;
  parametres: Record<string, number>;
}
export interface RefPort { composant: string; port: string }
export interface Liaison { id: string; de: RefPort; vers: RefPort }
export interface Projet { schemaVersion: 1; nom: string; composants: Composant[]; liaisons: Liaison[] }

const cle = (r: RefPort) => `${r.composant}.${r.port}`;

/** Raison du refus, ou null si la liaison est permise. */
export function refusLiaison(p: Projet, de: RefPort, vers: RefPort): string | null {
  for (const r of [de, vers]) {
    const c = p.composants.find((x) => x.id === r.composant);
    if (!c || !(PORTS[c.type] as readonly string[]).includes(r.port)) return `Port inconnu : ${cle(r)}`;
    if (p.liaisons.some((l) => cle(l.de) === cle(r) || cle(l.vers) === cle(r))) return `Port déjà relié : ${cle(r)}`;
  }
  return de.composant === vers.composant ? 'Un composant ne peut pas être relié à lui-même.' : null;
}

export function supprimer(p: Projet, id: string): Projet {
  return {
    ...p,
    composants: p.composants.filter((c) => c.id !== id),
    liaisons: p.liaisons.filter((l) => l.de.composant !== id && l.vers.composant !== id),
  };
}

export const exporter = (p: Projet) => JSON.stringify(p, null, 2);

export type Import = { ok: true; projet: Projet } | { ok: false; erreur: string };
const objet = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

export function importer(texte: string): Import {
  const non = (erreur: string): Import => ({ ok: false, erreur });
  if (texte.length > 1_000_000) return non('Fichier trop volumineux.');
  let d: unknown;
  try { d = JSON.parse(texte); } catch { return non('Ce fichier n’est pas un JSON valide.'); }
  if (!objet(d) || d.schemaVersion !== 1) return non('Version de projet inconnue.');
  if (typeof d.nom !== 'string' || !Array.isArray(d.composants) || !Array.isArray(d.liaisons)) return non('Projet incomplet.');

  const projet: Projet = { schemaVersion: 1, nom: d.nom, composants: [], liaisons: [] };
  for (const c of d.composants as unknown[]) {
    if (!objet(c) || typeof c.id !== 'string' || !Object.hasOwn(PORTS, String(c.type))
      || !Number.isFinite(c.x) || !Number.isFinite(c.y) || ![0, 90, 180, 270].includes(c.rotation as number)
      || !objet(c.parametres) || !Object.values(c.parametres).every((v) => Number.isFinite(v)))
      return non('Un composant est invalide.');
    if (projet.composants.some((x) => x.id === c.id)) return non('Deux composants ont le même identifiant.');
    projet.composants.push(c as unknown as Composant);
  }
  for (const l of d.liaisons as unknown[]) {
    if (!objet(l) || typeof l.id !== 'string' || !objet(l.de) || !objet(l.vers)) return non('Une liaison est invalide.');
    const liaison = l as unknown as Liaison;
    const raison = refusLiaison(projet, liaison.de, liaison.vers);
    if (raison) return non(raison);
    projet.liaisons.push(liaison);
  }
  return { ok: true, projet };
}
