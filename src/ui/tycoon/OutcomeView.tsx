import { PROMISE_LABEL } from '../../content/tycoon';
import { eur, type Project, type TycoonState, type Voice } from '../../tycoon/engine';
import { Icon } from '../career/Icon';

export const VERDICT_LABEL = {
  reussi: 'Recette réussie',
  partiel: 'Recette partielle',
  correction: 'Recette manquée : correction attendue',
  rattrape: 'Rattrapé après correction',
  echec: 'Échec',
} as const;

export function Stars({ n }: { n: number }) {
  return (
    <span className="stars" aria-label={`Appréciation : ${n} sur 5`}>
      {'★★★★★'.slice(0, n)}
      <span className="stars-off">{'★★★★★'.slice(n)}</span>
    </span>
  );
}

export function Voices({ voices }: { voices: Voice[] }) {
  return (
    <ul className="voices">
      {voices.map((v, i) => (
        <li key={i}>
          <p className="voice-who">{v.who}</p>
          <p>{v.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Débrief : un fait du moteur relié à chaque décision, l'avis du client et le résultat financier. */
export function OutcomeView({ p }: { s: TycoonState; p: Project }) {
  const o = p.outcome!;
  return (
    <div className="outcome">
      <p className="outcome-head">
        <strong>{VERDICT_LABEL[o.verdict]}</strong> · semaine {o.week} · <Stars n={o.rating} />
      </p>
      <ul className="results">
        {o.results.map((r) => (
          <li key={r.promise} className={r.ok ? 'ok' : 'ko'}>
            <Icon name={r.ok ? 'check' : 'alert'} size={16} /> {PROMISE_LABEL[r.promise]}
            <span className="sr-only">{r.ok ? ' : tenu' : ' : manqué'}</span>
          </li>
        ))}
      </ul>
      <ul className="facts">
        {o.facts.map((f, i) => (
          <li key={i}>{f}</li>
        ))}
      </ul>
      <p className="small">{o.paid > 0 ? `Solde encaissé : ${eur(o.paid)}.` : o.verdict === 'correction' ? 'Solde en attente de la correction.' : 'Aucun solde encaissé.'}</p>
      <Voices voices={o.voices} />
    </div>
  );
}
