/**
 * Accueil : choisir entre l'entreprise Tycoon (saison au tour par tour) et l'ancienne carrière idle.
 * Lit les deux sauvegardes sans ouvrir de session : aucune partie n'est modifiée ici.
 */
import { useEffect, useState } from 'react';
import { STAGES } from '../content/career';
import { SEASON_WEEKS } from '../content/tycoon';
import { validateCareerSave, type CareerSave } from '../career/save';
import { money } from '../career/format';
import { eur } from '../tycoon/engine';
import { validateTycoonSave, type TycoonSave } from '../tycoon/save';
import { openDb, readKey } from '../storage/idb';
import { Icon } from './career/Icon';
import { downloadJson, TYCOON_KEY } from './tycoon/useTycoonSession';

export type Mode = 'home' | 'tycoon' | 'career';

interface Saves {
  tycoon: TycoonSave | null;
  career: CareerSave | null;
  careerError: string | null;
  storage: boolean;
}

async function readSaves(): Promise<Saves> {
  let db: IDBDatabase;
  try {
    db = await openDb();
  } catch {
    return { tycoon: null, career: null, careerError: null, storage: false };
  }
  try {
    const [t, c] = await Promise.all([readKey(db, TYCOON_KEY), readKey(db, 'career')]);
    const vt = t === undefined ? null : validateTycoonSave(t);
    const vc = c === undefined ? null : validateCareerSave(c);
    return {
      tycoon: vt?.ok ? vt.save : null,
      career: vc?.ok ? vc.save : null,
      careerError: vc && !vc.ok ? vc.error : null,
      storage: true,
    };
  } finally {
    db.close();
  }
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

export function Home({ onOpen }: { onOpen(mode: Exclude<Mode, 'home'>): void }) {
  const [saves, setSaves] = useState<Saves | null>(null);

  useEffect(() => {
    let alive = true;
    readSaves().then((s) => alive && setSaves(s));
    return () => {
      alive = false;
    };
  }, []);

  const t = saves?.tycoon?.world;
  const c = saves?.career;

  return (
    <div className="home">
      <header className="home-head">
        <span className="logo" aria-hidden="true">
          <Icon name="rack" size={26} />
        </span>
        <div>
          <h1>IdleDataLab</h1>
          <p className="muted">Fonde ton hébergeur régional, une semaine après l’autre.</p>
        </div>
      </header>

      <main className="home-grid" aria-busy={saves === null}>
        <section className="panel home-card home-main" aria-labelledby="home-tycoon">
          <p className="home-kicker">Nouveau · saison pilote de {SEASON_WEEKS} semaines</p>
          <h2 id="home-tycoon">Ton hébergeur</h2>
          <p>
            Seul dans ton garage, enchaîne les projets de clients : prépare, installe, teste, puis vis le soir du rendez-vous. Chaque bilan te note sur 10 et t’indique une
            piste. Transforme ensuite tes plans en offres à ton prix.
          </p>
          <ul className="home-points">
            <li>
              <Icon name="briefcase" size={18} /> Trois phases par projet, une semaine chacune : tu décides, la séquence rejoue le résultat
            </li>
            <li>
              <Icon name="plug" size={18} /> Deux circuits électriques : le placement décide de ce qui tombe ensemble
            </li>
            <li>
              <Icon name="calendar" size={18} /> Au tour par tour : rien ne bouge pendant ton absence
            </li>
          </ul>
          <div className="actions">
            {t ? (
              <button type="button" className="btn btn-primary" onClick={() => onOpen('tycoon')}>
                Reprendre mon entreprise
                <small>
                  Semaine {Math.min(t.week, SEASON_WEEKS)}/{SEASON_WEEKS} · {eur(t.cash)}
                </small>
              </button>
            ) : (
              <button type="button" className="btn btn-primary" onClick={() => onOpen('tycoon')} disabled={saves === null}>
                Nouvelle entreprise
                <small>8 000 € en caisse, une baie, toi seul au garage</small>
              </button>
            )}
          </div>
        </section>

        <section className="panel home-card" aria-labelledby="home-career">
          <p className="home-kicker">Mode idle</p>
          <h2 id="home-career">Ancienne carrière</h2>
          {c ? (
            <>
              <p>
                Sauvegarde trouvée : {STAGES[c.world.stage]?.name ?? 'carrière'}, {money(c.world.allTimeEarned)} gagnés au total. Enregistrée le {dateFmt.format(c.savedAt)}.
              </p>
              <p className="muted small">Elle reste intacte : la nouvelle entreprise ne la reprend pas et ne la convertit pas.</p>
              <div className="actions">
                <button type="button" className="btn" onClick={() => onOpen('career')}>
                  Reprendre mon ancienne carrière
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => downloadJson(c, 'idledatalab-carriere')}>
                  Exporter la sauvegarde
                </button>
              </div>
            </>
          ) : (
            <>
              <p>Le jeu incrémental d’origine : clique, achète du matériel et laisse tourner, même hors ligne.</p>
              {saves?.careerError && (
                <p className="error small" role="alert">
                  Une sauvegarde de carrière existe mais elle est illisible ({saves.careerError}).
                </p>
              )}
              <div className="actions">
                <button type="button" className="btn" onClick={() => onOpen('career')} disabled={saves === null}>
                  Jouer en mode idle
                </button>
              </div>
            </>
          )}
        </section>
      </main>
      {saves && !saves.storage && (
        <p className="banner" role="status">
          Sauvegarde du navigateur indisponible : pense à exporter ta partie depuis le jeu.
        </p>
      )}
    </div>
  );
}
