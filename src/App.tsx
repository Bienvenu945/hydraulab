import { useState } from 'react';
import { APP } from './app-info';
import { Intervention } from './Intervention';
import { SCENARIOS, type Scenario } from './scenarios';

export function App() {
  const [s, setS] = useState<Scenario | null>(null);
  if (s) return <Intervention s={s} quitter={() => setS(null)} />;
  return (
    <main>
      <h1>{APP.nom}</h1>
      <p>{APP.promesse}</p>
      {SCENARIOS.map((x) => (
        <button key={x.id} onClick={() => setS(x)}>{x.id} : {x.plainte}</button>
      ))}
    </main>
  );
}
