import { useState } from "react";
import { leaderboard } from "../../core/stats/stats";
import type { Profile } from "../../core/storage/model";
import { PlayerCharacter } from "../../scene/Characters";
import { formatPercent, type Translator } from "../../i18n/strings";
import { useSave } from "../store";

export function LeaderboardScreen({ profile, t, onDone, onTest }: { profile: Profile; t: Translator; onDone: () => void; onTest: () => void }) {
  const save = useSave();
  const [lang, setLang] = useState<"lt" | "en">(profile.settings.exerciseLanguage);
  const rows = leaderboard(save.profiles, lang);
  const ui = profile.settings.uiLanguage;
  const date = (at: number) => new Intl.DateTimeFormat(ui === "lt" ? "lt-LT" : "en-US", { dateStyle: "medium" }).format(at);
  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide" aria-labelledby="lb-title">
        <h1 id="lb-title">{t("leaderboardTitle")}</h1>
        <p className="kl-muted">{t("leaderboardHint")}</p>
        <div className="kl-segmented" role="group" aria-label={t("exerciseLanguage")}>
          {(["lt", "en"] as const).map((l) => (
            <button key={l} type="button" aria-pressed={lang === l} onClick={() => setLang(l)}>{t(`lang_${l}`)}</button>
          ))}
        </div>
        {rows.length === 0 ? (
          <p className="kl-muted" data-testid="lb-empty">{t("leaderboardEmpty")}</p>
        ) : (
          <ol className="kl-board" data-testid="leaderboard">
            {rows.map((r, i) => (
              <li key={r.profileId} className={r.profileId === profile.id ? "is-me" : ""}>
                <span className={`kl-board-rank r${i + 1}`}>{i + 1}</span>
                <span className="kl-board-avatar" aria-hidden="true">
                  <PlayerCharacter avatar={r.avatar as Profile["avatar"]} mood="idle" size={40} />
                </span>
                <span className="kl-board-name">
                  <span>
                    <strong>{r.name}</strong>
                    {r.profileId === profile.id && <small> ({t("leaderboardYou")})</small>}
                  </span>
                  <small>{date(r.test.at)}</small>
                </span>
                <span className="kl-board-wpm"><strong>{r.test.wpm}</strong> {t("wpm")}</span>
                <span className="kl-board-acc">{formatPercent(r.test.accuracy, ui)}</span>
              </li>
            ))}
          </ol>
        )}
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary" onClick={onTest}>{t("speedTest")}</button>
          <button className="kl-btn" onClick={onDone}>{t("back")}</button>
        </div>
      </section>
    </main>
  );
}
