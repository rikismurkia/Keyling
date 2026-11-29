import type { SessionReport } from "../../core/game/session";
import type { Profile } from "../../core/storage/model";
import { formatPercent, keyLabel, type Translator } from "../../i18n/strings";
import { EarnedList } from "./EarnedList";

function signed(n: number, digits = 0): string {
  const v = n.toFixed(digits);
  return n > 0 ? `+${v}` : v;
}

export function Results({ report, profile, t, onAgain, onHome, earned = [] }: {
  report: SessionReport; profile: Profile; t: Translator; onAgain: () => void; onHome: () => void; earned?: string[];
}) {
  const { summary } = report;
  const lang = profile.settings.uiLanguage;
  const wpm = summary.cpm !== null ? Math.round(summary.cpm / 5) : null;
  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide kl-results" aria-labelledby="results-title">
        <h1 id="results-title">{t("sessionDone")}</h1>
        <div className="kl-stats-row kl-stats-big">
          <div>
            <strong>{formatPercent(summary.accuracy, lang)}</strong>
            <span>{t("accuracy")}</span>
            {report.accuracyDelta !== null && <em>{signed(report.accuracyDelta * 100)} pp</em>}
          </div>
          <div>
            <strong>{summary.cpm ?? "–"}</strong>
            <span>{t("correctPerMinute")}</span>
            {report.cpmDelta !== null && <em>{signed(report.cpmDelta)}</em>}
          </div>
        </div>
        {report.cpmDelta === null && <p className="kl-muted">{t("firstSession")}</p>}
        {wpm !== null && <p className="kl-muted kl-small">{t("wpmNote", { wpm })}</p>}

        {profile.settings.showRewards && earned.length > 0 && <EarnedList earned={earned} t={t} />}
        {summary.unlocked.length > 0 && (
          <p className="kl-unlock">{t("unlocked", { keys: summary.unlocked.map((c) => keyLabel(c, t)).join(" ") })}</p>
        )}
        {report.improvement && (
          <div className="kl-result-block">
            <h2>{t("improvement")}</h2>
            <p>
              {report.improvement.kind === "accuracy"
                ? t("improvedAccuracy", {
                    key: keyLabel(report.improvement.char, t),
                    before: formatPercent(report.improvement.before, lang),
                    after: formatPercent(report.improvement.after, lang),
                  })
                : t("improvedSpeed", {
                    key: keyLabel(report.improvement.char, t),
                    before: Math.round(report.improvement.before),
                    after: Math.round(report.improvement.after),
                  })}
            </p>
          </div>
        )}
        {report.practiceKeys.length > 0 && (
          <div className="kl-result-block">
            <h2>{t("practiceKeys")}</h2>
            <div className="kl-keys-strip">
              {report.practiceKeys.map((c) => (
                <span key={c} className="is-next">{keyLabel(c, t)}</span>
              ))}
            </div>
          </div>
        )}
        <div className="kl-card-actions">
          <button className="kl-btn" onClick={onHome}>{t("backHome")}</button>
          <button className="kl-btn kl-btn-primary" autoFocus onClick={onAgain}>{t("playAgain")}</button>
        </div>
      </section>
    </main>
  );
}
