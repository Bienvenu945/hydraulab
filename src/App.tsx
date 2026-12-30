import { APP } from './app-info';

export function App() {
  return (
    <main>
      <h1>{APP.nom}</h1>
      <p>{APP.promesse}</p>
      <p className="etat">Version de fondation : aucun scénario n’est encore disponible.</p>
    </main>
  );
}
