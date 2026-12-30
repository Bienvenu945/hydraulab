import { useState } from 'react';
import { Atelier } from './Atelier';
import { APP } from './app-info';
import { Intervention } from './Intervention';
import { SCENARIOS, type Scenario } from './scenarios';

export function App() {
  const [s, setS] = useState<Scenario | null>(null);
  const [atelier, setAtelier] = useState(false);
  if (atelier) return <Atelier quitter={() => setAtelier(false)} />;
  if (s) return <Intervention s={s} quitter={() => setS(null)} />;
  return (
    <main>
      <h1>{APP.nom}</h1>
      <p>{APP.promesse}</p>
      <button onClick={() => setAtelier(true)}>Atelier : dessiner un circuit</button>
      <h2>Dépannage</h2>
      {SCENARIOS.map((x) => (
        <button key={x.id} onClick={() => setS(x)}>{x.id} : {x.plainte}</button>
      ))}
    </main>
  );
}
