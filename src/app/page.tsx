import StartForm from "@/components/StartForm";
import { getRanking } from "@/lib/game";

export const dynamic = "force-dynamic";

export default async function Home() {
  let ranking: Awaited<ReturnType<typeof getRanking>> = [];
  let error = "";
  try { ranking = await getRanking(); } catch (e: any) { error = e.message; }

  return (
    <main className="home">
      <div className="home-shell">
        <section className="home-hero">
          <div className="home-intro">
            <span className="home-kicker"><span className="kicker-dot" />Gra geograficzna</span>
            <h1 className="home-title">Zgadnij<br /><span>miasto</span></h1>
            <p className="home-description">
              Sprawdź, jak dobrze znasz Polskę. Zaznacz na mapie miejsce, w którym leży wylosowane miasto,
              i zbierz jak najwięcej punktów.
            </p>
            <ul className="home-highlights">
              <li><strong>5</strong><span>rund</span></li>
              <li><strong>60 s</strong><span>na rundę</span></li>
              <li><strong>Top 20</strong><span>w rankingu</span></li>
            </ul>
          </div>

          <div className="home-start-card">
            <span className="card-overline">Nowa gra</span>
            <h2>Gotowy na pierwsze miasto?</h2>
            <p>Wpisz nick i sprawdź swój zmysł orientacji.</p>
            <StartForm />
            <p className="card-note"></p>
          </div>
        </section>

        <section className="home-ranking" aria-labelledby="ranking-title">
          <div className="ranking-heading">
            <div>
              <span className="card-overline">Najlepsze wyniki</span>
              <h2 id="ranking-title">Ranking</h2>
            </div>
            {ranking.length > 0 && <span className="ranking-count">Top 20</span>}
          </div>
          {error && <p className="err">Nie udało się wczytać rankingu: {error}</p>}
          {!error && ranking.length === 0 && <p className="muted">Jeszcze nie ma wyników. Zagraj jako pierwszy!</p>}
          {ranking.length > 0 && (
            <>
              <ol className="podium" aria-label="Podium najlepszych graczy">
                {ranking.slice(0, 3).map((r, index) => (
                  <li key={r.id} className={`podium-card podium-place-${index + 1}`}>
                    <span className="podium-medal">{index + 1}</span>
                    <span className="podium-place">{index + 1}. miejsce</span>
                    <strong className="podium-nick" title={r.nick}>{r.nick}</strong>
                    <span className="podium-score">{r.total_score}<small> pkt</small></span>
                  </li>
                ))}
              </ol>
              {ranking.length > 3 && (
                <>
                  <div className="ranking-rest-heading">
                    <h3>Pozostali gracze</h3>
                    <span>Miejsca 4–{ranking.length}</span>
                  </div>
                  <ol className="ranking-list" start={4}>
                    {ranking.slice(3).map((r, index) => (
                      <li key={r.id}>
                        <span className="rank-number">{String(index + 4).padStart(2, "0")}</span>
                        <span className="ranking-nick">{r.nick}</span>
                        <b className="ranking-score">{r.total_score}<small> pkt</small></b>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
