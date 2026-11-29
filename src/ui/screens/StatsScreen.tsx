import { getLayout } from "../../core/layouts/layouts";
import { dailySeries, keyHeat, totals, weakestKeys } from "../../core/stats/stats";
import type { Profile } from "../../core/storage/model";
import { formatPercent, keyLabel, type Translator } from "../../i18n/strings";
import { progressFor } from "../store";
import { KeyMap } from "../stats/KeyMap";
import { LineChart } from "../stats/LineChart";
import { MODE_LABEL } from "./SettingsScreen";

export function formatDuration(ms: number, t: Translator): string {
  const mins = Math.round(ms / 60000);
  return mins >= 60 ? t("hoursMinutes", { h: Math.floor(mins / 60), m: mins % 60 }) : t("minutesShort", { n: mins });
}

export function StatsScreen({ profile, t, onDone }: { profile: Profile; t: Translator; onDone: () => void }) {
  const ui = profile.settings.uiLanguage;
  const locale = ui === "lt" ? "lt-LT" : "en-US";
  const shortDate = (d: string | number) =>
    new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" }).format(typeof d === "number" ? d : new Date(`${d}T12:00:00`));
  const longDate = (at: number) => new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short" }).format(at);

  const layoutId = profile.settings.layoutId;
  const sessions = profile.sessions.filter((s) => s.layoutId === layoutId);
  const tot = totals(profile.sessions, profile.speedTests);
  const days = dailySeries(sessions);
  const heat = keyHeat(progressFor(profile).keys);
  const weak = weakestKeys(heat);
  const tests = profile.speedTests.slice(-30);
  const empty = profile.sessions.length === 0 && profile.speedTests.length === 0;
  const pct = (v: number) => formatPercent(v, ui);

  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide kl-stats" aria-labelledby="stats-title">
        <h1 id="stats-title">{t("statsTitle")}</h1>
        {empty ? (
          <p className="kl-muted" data-testid="stats-empty">{t("statsEmpty")}</p>
        ) : (
          <>
            <div className="kl-tiles" data-testid="stats-tiles">
              <div><span>{t("statPracticeTime")}</span><strong>{formatDuration(tot.practiceMs, t)}</strong></div>
              <div><span>{t("statCorrectChars")}</span><strong>{tot.correctChars.toLocaleString(locale)}</strong></div>
              <div><span>{t("statStreak")}</span><strong>{tot.streak}</strong><small>{t("statStreakBest", { n: tot.bestStreak })}</small></div>
              <div><span>{t("statDays")}</span><strong>{tot.daysPracticed}</strong></div>
              <div><span>{t("statBestWpm")}</span><strong>{tot.bestWpm ? `${tot.bestWpm.wpm} ${t("wpm")}` : "–"}</strong></div>
              <div><span>{t("statBestCpm")}</span><strong>{tot.bestCpm ?? "–"}</strong><small>{t("cpmUnit")}</small></div>
            </div>

            <div className="kl-chart-grid-2">
              <LineChart
                title={`${t("chartSpeed")} (${t("cpmUnit")})`}
                points={days.filter((d) => d.cpm !== null).map((d) => ({ label: shortDate(d.day), value: d.cpm! }))}
                format={(v) => String(Math.round(v))}
                tableLabel={t("chartTable")}
                emptyText={t("chartNeedMore")}
                testId="chart-speed"
              />
              <LineChart
                title={t("chartAccuracy")}
                points={days.filter((d) => d.accuracy !== null).map((d) => ({ label: shortDate(d.day), value: d.accuracy! }))}
                format={pct}
                max={1}
                tableLabel={t("chartTable")}
                emptyText={t("chartNeedMore")}
              />
            </div>
            {tests.length > 0 && (
              <LineChart
                title={`${t("chartTests")} (${t("wpm")})`}
                points={tests.map((x) => ({ label: shortDate(x.at), value: x.wpm }))}
                format={(v) => String(Math.round(v))}
                tableLabel={t("chartTable")}
                emptyText={t("chartNeedMore")}
                testId="chart-tests"
              />
            )}

            <h2>{t("keyMapTitle")}</h2>
            <p className="kl-muted kl-small">{t("keyMapHint")}</p>
            <KeyMap layout={getLayout(layoutId)} heat={heat} t={t} ui={ui} />
            {weak.length > 0 && (
              <p className="kl-weak">
                <strong>{t("weakKeys")}:</strong>{" "}
                {weak.map((w) => (
                  <span key={w.char} className="kl-weak-key">{keyLabel(w.char, t)} <small>{pct(w.accuracy)}</small></span>
                ))}
              </p>
            )}

            {sessions.length > 0 && (
              <>
                <h2>{t("historyTitle")}</h2>
                <div className="kl-table-wrap">
                  <table className="kl-table" data-testid="history">
                    <thead><tr><th>{t("colDate")}</th><th>{t("colMode")}</th><th>{t("colTime")}</th><th>{t("cpmUnit")}</th><th>{t("accuracy")}</th></tr></thead>
                    <tbody>
                      {[...sessions].reverse().slice(0, 20).map((s) => (
                        <tr key={s.at}>
                          <td>{longDate(s.at)}</td>
                          <td>{t(MODE_LABEL[s.mode as keyof typeof MODE_LABEL] ?? "modeLearning")}{s.content === "sentences" && ` · ${t("sentences")}`}</td>
                          <td>{formatDuration(s.activeMs, t)}</td>
                          <td>{s.cpm ?? "–"}</td>
                          <td>{formatPercent(s.accuracy, ui)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
            {profile.speedTests.length > 0 && (
              <>
                <h2>{t("testsTitle")}</h2>
                <div className="kl-table-wrap">
                  <table className="kl-table" data-testid="tests">
                    <thead><tr><th>{t("colDate")}</th><th>{t("wpm")}</th><th>{t("accuracy")}</th><th>{t("correctWords")}</th><th>{t("wrongWords")}</th></tr></thead>
                    <tbody>
                      {[...profile.speedTests].reverse().slice(0, 20).map((x) => (
                        <tr key={x.at}>
                          <td>{longDate(x.at)} · {t(`lang_${x.language}` as never)}</td>
                          <td><strong>{x.wpm}</strong></td>
                          <td>{pct(x.accuracy)}</td>
                          <td>{x.wordsCorrect}</td>
                          <td>{x.wordsWrong}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </>
        )}
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary" onClick={onDone} autoFocus>{t("back")}</button>
        </div>
      </section>
    </main>
  );
}
