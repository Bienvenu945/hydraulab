import { useEffect, useState } from 'react';
import {
  Background, ConnectionMode, Controls, Handle, Position, ReactFlow, useNodesState, useUpdateNodeInternals,
  type Node, type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { effacer, enregistrer, lister, type Fiche } from './storage/projets';
import { PORTS, exporter, importer, refusLiaison, supprimer, type Composant, type Projet, type TypeComposant } from './circuit/modele';

const NOMS: Record<TypeComposant, string> = {
  pompe: 'Pompe', reservoir: 'Réservoir', limiteur: 'Limiteur', distributeur: 'Distributeur 4/3',
  verin: 'Vérin', manometre: 'Manomètre', jonction: 'Jonction',
};
// Côté de chaque port avant rotation : 0 haut, 1 droite, 2 bas, 3 gauche (même ordre que PORTS).
const COTES: Record<TypeComposant, number[]> = {
  pompe: [0, 2], reservoir: [0, 0, 1], limiteur: [0, 2], distributeur: [2, 2, 0, 0],
  verin: [2, 2], manometre: [2], jonction: [3, 0, 1, 2],
};
const POSITIONS = [Position.Top, Position.Right, Position.Bottom, Position.Left];
type Noeud = Node<{ c: Composant }, 'c'>;

function Bloc({ id, data: { c }, selected }: NodeProps<Noeud>) {
  const actualiser = useUpdateNodeInternals();
  useEffect(() => actualiser(id), [id, c.rotation, actualiser]);
  const cotes = COTES[c.type].map((s) => (s + c.rotation / 90) % 4);
  return (
    <div className={selected ? 'bloc choisi' : 'bloc'}>
      {NOMS[c.type]}
      {PORTS[c.type].map((port, i) => {
        const freres = cotes.filter((s) => s === cotes[i]).length;
        const rang = cotes.slice(0, i).filter((s) => s === cotes[i]).length;
        const decalage = `${((rang + 1) * 100) / (freres + 1)}%`;
        return (
          <Handle key={port} id={port} type="source" position={POSITIONS[cotes[i]]}
            style={cotes[i] % 2 === 0 ? { left: decalage } : { top: decalage }}>
            <span className="port">{port}</span>
          </Handle>
        );
      })}
    </div>
  );
}
const types = { c: Bloc };
const VIDE: Projet = { schemaVersion: 1, nom: 'Sans titre', composants: [], liaisons: [] };

export function Atelier({ quitter }: { quitter: () => void }) {
  const [h, setH] = useState(() => ({ id: crypto.randomUUID() as string, passe: [] as Projet[], p: VIDE, futur: [] as Projet[] }));
  const [fiches, setFiches] = useState<Fiche[]>([]);
  const [pret, setPret] = useState(false);
  const [statut, setStatut] = useState('Chargement…');
  const [nodes, setNodes, onNodesChange] = useNodesState<Noeud>([]);
  const [lien, setLien] = useState('');
  const [message, setMessage] = useState('');
  const p = h.p;
  const choisi = p.composants.find((c) => nodes.some((n) => n.id === c.id && n.selected));

  const ouvrir = (id: string, projet: Projet) => { setH({ id, passe: [], p: projet, futur: [] }); setLien(''); setMessage(''); };
  const echec = () => setStatut('Non enregistré : exportez le projet.');

  useEffect(() => {
    lister().then((f) => { setFiches(f); if (f[0]) ouvrir(f[0].id, f[0].projet); setStatut(''); })
      .catch(echec).finally(() => setPret(true));
  }, []);
  useEffect(() => {
    if (!pret || p === VIDE) return;
    setStatut('Enregistrement…');
    enregistrer(h.id, p).then(lister).then((f) => {
      setFiches(f); setStatut('Enregistré');
      void navigator.storage?.persist?.();
    }).catch(echec);
  }, [pret, h.id, p]);

  const telecharger = () => {
    const url = URL.createObjectURL(new Blob([exporter(p)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `${p.nom.replace(/[^\p{L}\p{N} _-]/gu, '') || 'projet'}.json`; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const charger = async (fichier?: File) => {
    if (!fichier) return;
    const r = importer(await fichier.text());
    if (r.ok) ouvrir(crypto.randomUUID(), r.projet); else setMessage(r.erreur);
  };
  const supprimerProjet = () => {
    if (!confirm(`Supprimer « ${p.nom} » ?`)) return;
    effacer(h.id).then(lister).then((f) => { setFiches(f); ouvrir(crypto.randomUUID(), VIDE); setStatut(''); }).catch(echec);
  };

  useEffect(() => {
    setNodes((avant) => p.composants.map((c) => ({
      ...avant.find((n) => n.id === c.id), id: c.id, type: 'c' as const, position: { x: c.x, y: c.y }, data: { c },
    })));
  }, [p, setNodes]);

  const changer = (suivant: Projet) => { setH({ ...h, passe: [...h.passe, p], p: suivant, futur: [] }); setMessage(''); };
  const ajouter = (type: TypeComposant, modele?: Composant) => {
    const n = p.composants.length;
    changer({ ...p, composants: [...p.composants, {
      id: crypto.randomUUID(), type, rotation: modele?.rotation ?? 0, parametres: { ...modele?.parametres },
      x: modele ? modele.x + 40 : (n % 3) * 140, y: modele ? modele.y + 40 : Math.floor(n / 3) * 130,
    }] });
  };
  const annuler = () => h.passe.length && setH({ ...h, passe: h.passe.slice(0, -1), p: h.passe[h.passe.length - 1], futur: [p, ...h.futur] });
  const retablir = () => h.futur.length && setH({ ...h, passe: [...h.passe, p], p: h.futur[0], futur: h.futur.slice(1) });

  return (
    <div className="atelier">
      <div className="barre">
        <button onClick={quitter}>Retour</button>
        <select value="" aria-label="Ajouter un composant" onChange={(e) => ajouter(e.target.value as TypeComposant)}>
          <option value="">Ajouter…</option>
          {(Object.keys(NOMS) as TypeComposant[]).map((t) => <option key={t} value={t}>{NOMS[t]}</option>)}
        </select>
        <button disabled={!h.passe.length} onClick={annuler}>Annuler</button>
        <button disabled={!h.futur.length} onClick={retablir}>Rétablir</button>
        {choisi && <>
          <button onClick={() => changer({ ...p, composants: p.composants.map((c) => c.id === choisi.id ? { ...c, rotation: ((c.rotation + 90) % 360) as Composant['rotation'] } : c) })}>Tourner</button>
          <button onClick={() => ajouter(choisi.type, choisi)}>Dupliquer</button>
          <button onClick={() => changer(supprimer(p, choisi.id))}>Supprimer</button>
        </>}
        {p.liaisons.some((l) => l.id === lien) &&
          <button onClick={() => changer({ ...p, liaisons: p.liaisons.filter((l) => l.id !== lien) })}>Supprimer la liaison</button>}
      </div>
      <details>
        <summary>Projet : {p.nom} {statut && `(${statut})`}</summary>
        <div className="barre">
          <input key={h.id + p.nom} defaultValue={p.nom} aria-label="Nom du projet"
            onBlur={(e) => e.target.value !== p.nom && changer({ ...p, nom: e.target.value || 'Sans titre' })} />
          <select value="" aria-label="Ouvrir un projet" onChange={(e) => { const f = fiches.find((x) => x.id === e.target.value); if (f) ouvrir(f.id, f.projet); }}>
            <option value="">Ouvrir…</option>
            {fiches.map((f) => <option key={f.id} value={f.id}>{f.projet.nom} ({new Date(f.maj).toLocaleDateString('fr')})</option>)}
          </select>
          <button onClick={() => ouvrir(crypto.randomUUID(), VIDE)}>Nouveau</button>
          <button onClick={() => ouvrir(crypto.randomUUID(), { ...p, nom: `${p.nom} (copie)` })}>Copier</button>
          <button onClick={supprimerProjet}>Effacer le projet</button>
          <button onClick={telecharger}>Exporter</button>
          <label>Importer <input type="file" accept=".json,application/json" onChange={(e) => { void charger(e.target.files?.[0]); e.target.value = ''; }} /></label>
        </div>
      </details>
      <p role="status">{message || 'Touchez un port puis un autre pour les relier.'}</p>
      <div className="canevas">
        <ReactFlow nodes={nodes} nodeTypes={types} onNodesChange={onNodesChange}
          edges={p.liaisons.map((l) => ({ id: l.id, source: l.de.composant, sourceHandle: l.de.port,
            target: l.vers.composant, targetHandle: l.vers.port, type: 'step', selected: l.id === lien }))}
          connectionMode={ConnectionMode.Loose} snapToGrid snapGrid={[20, 20]} deleteKeyCode={null} colorMode="dark" fitView
          onEdgeClick={(_, e) => setLien(e.id)} onPaneClick={() => setLien('')}
          onNodeDragStop={(_, __, bouges) => changer({ ...p, composants: p.composants.map((c) => {
            const n = bouges.find((b) => b.id === c.id);
            return n ? { ...c, x: n.position.x, y: n.position.y } : c;
          }) })}
          onConnect={(x) => {
            const de = { composant: x.source, port: x.sourceHandle ?? '' };
            const vers = { composant: x.target, port: x.targetHandle ?? '' };
            const raison = refusLiaison(p, de, vers);
            if (raison) setMessage(raison.startsWith('Port déjà') ? 'Ce port est déjà relié. Ajoutez une jonction.' : raison);
            else changer({ ...p, liaisons: [...p.liaisons, { id: crypto.randomUUID(), de, vers }] });
          }}>
          <Background gap={20} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>
    </div>
  );
}
