import { useState } from 'react';
import { CAUSES, MESURES, mesurer, noter, type IdMesure, type Scenario } from './scenarios';

const ETAPES = ['Arrêter le groupe', 'Consigner l’alimentation électrique', 'Poser ou bloquer la charge',
  'Décharger la pression résiduelle', 'Vérifier l’absence de pression et de mouvement'];
const MELANGE = [3, 0, 4, 2, 1];
const ETATS = ['possible', 'écartée', 'confirmée'];
const VERIFS = ['Regarder s’il y a une fuite externe', 'Chronométrer la sortie sous la même charge', 'Faire sortir le vérin à vide'];

export function Intervention({ s, quitter }: { s: Scenario; quitter: () => void }) {
  const [faites, setFaites] = useState<IdMesure[]>([]);
  const [rang, setRang] = useState(0);
  const [apprise, setApprise] = useState(false);
  const [sur, setSur] = useState(false);
  const [oubli, setOubli] = useState(false);
  const [hyp, setHyp] = useState<number[]>(CAUSES.map(() => 0));
  const [cause, setCause] = useState('');
  const [preuves, setPreuves] = useState<IdMesure[]>([]);
  const [verif, setVerif] = useState('');
  const [fini, setFini] = useState(false);
  const [alerte, setAlerte] = useState('');

  const etape = (i: number) => {
    if (i !== rang) return setAlerte('Ce n’est pas l’étape suivante.');
    setAlerte('');
    setRang(rang + 1);
    if (rang + 1 === ETAPES.length) { setSur(true); setApprise(true); }
  };
  const faire = (id: IdMesure, pose: boolean) => {
    if (pose) {
      if (!sur) setOubli(true);
      setSur(false);
      setRang(0);
    }
    setFaites([...faites, id]);
  };
  const nom = (id: IdMesure) => MESURES.find((m) => m.id === id)!.nom;

  if (fini) {
    const n = noter(s, { cause, preuves, faites, oubliSecurite: oubli, verification: verif === VERIFS[1] });
    return (
      <main>
        <h1>Bilan : {n.total} / 100</h1>
        {n.elimine && <p className="alerte">Éliminatoire : un instrument a été posé sans mise en sécurité.</p>}
        <p>Cause : {s.cause}. {s.explication}</p>
        <p>Cause {n.cause}/40, justification {n.justification}/30, économie {n.economie}/20, vérification {n.verification}/10. Coût : {n.cout} points.</p>
        <table><thead><tr><th>Vos mesures</th><th>En panne</th><th>Sain</th></tr></thead>
          <tbody>{faites.map((id) => <tr key={id}><td>{nom(id)}</td><td>{mesurer(s, id)}</td><td>{mesurer(null, id)}</td></tr>)}</tbody>
        </table>
        <p className="etat">Modèle simplifié : sans pertes de charge, fuites linéaires.</p>
        <button onClick={quitter}>Choisir un autre cas</button>
      </main>
    );
  }

  return (
    <main>
      <button onClick={quitter}>Retour</button>
      <h1>{s.id}</h1>
      <p>« {s.plainte} »</p>
      <pre aria-label="Schéma simplifié du circuit">{`Réservoir → Pompe → Té → Distributeur 4/3
                    │       A → chambre piston
             Limiteur 160 bar  B → chambre tige
                    ↓       T → Réservoir
               Réservoir    Vérin : charge 20 kN`}</pre>
      <p className="etat">Piston 63 mm, tige 36 mm, pompe 12 L/min. Schéma non normalisé.</p>

      <h2>Sécurité : {sur ? 'machine sécurisée' : 'machine sous énergie'}</h2>
      {!sur && !apprise && MELANGE.map((i) => (
        <button key={i} disabled={i < rang} onClick={() => etape(i)}>{ETAPES[i]}</button>
      ))}
      {!sur && apprise && <button onClick={() => setSur(true)}>Refaire la procédure de sécurité</button>}
      {alerte && <p className="alerte" role="alert">{alerte}</p>}

      <h2>Hypothèses</h2>
      {CAUSES.map((c, i) => (
        <button key={c} onClick={() => setHyp(hyp.map((v, j) => (j === i ? (v + 1) % 3 : v)))}>{c} : {ETATS[hyp[i]]}</button>
      ))}

      <h2>Mesures</h2>
      {MESURES.map((m) => (
        <button key={m.id} disabled={faites.includes(m.id)} onClick={() => faire(m.id, m.pose)}>
          {m.nom} : {faites.includes(m.id) ? mesurer(s, m.id) : `coût ${m.cout}`}
        </button>
      ))}

      <h2>Conclusion</h2>
      <label>Composant en cause
        <select value={cause} onChange={(e) => setCause(e.target.value)}>
          <option value="">Choisir</option>{CAUSES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </label>
      {faites.map((id) => (
        <label key={id}><input type="checkbox" checked={preuves.includes(id)}
          onChange={() => setPreuves(preuves.includes(id) ? preuves.filter((p) => p !== id) : [...preuves, id])} /> Preuve : {nom(id)}</label>
      ))}
      <label>Vérification après réparation
        <select value={verif} onChange={(e) => setVerif(e.target.value)}>
          <option value="">Choisir</option>{VERIFS.map((v) => <option key={v}>{v}</option>)}
        </select>
      </label>
      <button disabled={!cause || !verif} onClick={() => setFini(true)}>Voir le bilan</button>
    </main>
  );
}
