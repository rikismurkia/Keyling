import { getLayout } from "../../core/layouts/layouts";
import { activeKeys, nextGroup } from "../../core/learning/progress";
import type { Profile } from "../../core/storage/model";
import { PlayerCharacter, Monster } from "../../scene/Characters";
import { formatPercent, keyLabel, type Translator } from "../../i18n/strings";
import { orderFor, progressFor, selectProfile, updateProfile, useSave } from "../store";
import { MODE_LABEL } from "./SettingsScreen";
import { targetMsPerChar } from "../../core/learning/config";
import { unlockProgress } from "../../core/learning/unlockProgress";
import { unlockLine } from "../unlockText";

export function stageName(t: Translator, unlocked: string[], order: string[][]): string {
  const homeRow = new Set(["f", "j", "d", "k", "s", "l", "a", ";", " ", "g", "h"]);
  const local = new Set(["ą", "č", "ę", "ė", "į", "š", "ų", "ū", "ž"]);
  const all = order.flat();
  if (unlocked.length >= all.length) return t("stageFull");
  const last = unlocked[unlocked.length - 1] ?? "f";
  if (local.has(last)) return t("stageLocal");
  if (homeRow.has(last)) return t("stageHome");
  return t("stageReach");
}

export function Home({ profile, t, onPlay, onSettings, onNewProfile, onWardrobe, onSpeedTest, onStats, onLeaderboard }: {
  profile: Profile; t: Translator; onPlay: () => void; onSettings: () => void; onNewProfile: () => void; onWardrobe: () => void;
  onSpeedTest: () => void; onStats: () => void; onLeaderboard: () => void;
}) {
  const rewardsOn = profile.settings.showRewards;
  const eq = rewardsOn ? profile.rewards.equipped : { hat: null, palette: null, monster: null };
  const save = useSave();
  const order = orderFor(profile.settings);
  const progress = progressFor(profile);
  const active = activeKeys(progress, order);
  const total = order.flat().length;
  const next = nextGroup(progress, order);
  const last = [...profile.sessions].reverse().find((s) => s.layoutId === profile.settings.layoutId);
  const layout = getLayout(profile.settings.layoutId);
  const blocking = next ? unlockProgress(progress, order, targetMsPerChar(profile.settings.pace)).blocking.slice(0, 3) : [];
  const hasData = blocking.some((k) => k.attempts > 0);

  return (
    <main className="kl-page kl-home">
      <header className="kl-topbar">
        <div className="kl-brand-small">
          <span className="kl-logo" aria-hidden="true">K</span>
          <span>Keyling</span>
        </div>
        <nav className="kl-topbar-actions" aria-label={t("menu")}>
          {save.profiles.length > 1 && (
            <label className="kl-profile-switch">
              <span className="kl-visually-hidden">{t("switchProfile")}</span>
              <select value={profile.id} onChange={(e) => selectProfile(e.target.value)}>
                {save.profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </label>
          )}
          {rewardsOn && (
            <button className="kl-btn kl-btn-ghost" onClick={onWardrobe} data-testid="wardrobe">
              {t("wardrobe")} <span className="kl-badge">{profile.rewards.earned.length}</span>
            </button>
          )}
          <button className="kl-btn kl-btn-ghost" onClick={onStats} data-testid="stats">{t("stats")}</button>
          <button className="kl-btn kl-btn-ghost" onClick={onLeaderboard} data-testid="leaderboard-btn">{t("leaderboard")}</button>
          <button className="kl-btn kl-btn-ghost" onClick={onNewProfile}>{t("newProfile")}</button>
          <button className="kl-btn kl-btn-ghost" onClick={onSettings}>{t("settings")}</button>
        </nav>
      </header>

      <section className="kl-hero">
        <div className="kl-hero-art" aria-hidden="true">
          <Monster mood="stroll" size={110} variant={eq.monster} />
          <PlayerCharacter avatar={profile.avatar} mood="idle" size={90} hat={eq.hat} palette={eq.palette} />
        </div>
        <div className="kl-hero-text">
          <p className="kl-muted">{profile.name}</p>
          <h1>
            {t("stage")}: {stageName(t, active, order)}
          </h1>
          <p className="kl-muted">
            {t("keysLearned", { n: active.length, total })} · {layout.name}
          </p>
          <div className="kl-keys-strip" aria-label={t("keysLearned", { n: active.length, total })}>
            {order.flat().map((c) => (
              <span key={c} className={active.includes(c) ? "is-on" : next?.includes(c) ? "is-next" : ""}>
                {c === " " ? "␣" : c === "⇧" ? <abbr title={t("capitals")}>Aa</abbr> : keyLabel(c, t)}
              </span>
            ))}
          </div>
          {hasData && next && (
            <ul className="kl-home-unlock" aria-label={t("unlockTitle", { keys: next.map((c) => keyLabel(c, t)).join(" ") })}>
              {blocking.map((k) => (
                <li key={k.char}>{unlockLine(k, t, profile.settings.uiLanguage)}</li>
              ))}
            </ul>
          )}
          <div className="kl-segmented kl-mode-pick" role="group" aria-label={t("mode")}>
            {(["learning", "calm", "challenge"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={profile.settings.mode === m}
                onClick={() => updateProfile(profile.id, (p) => ({ ...p, settings: { ...p.settings, mode: m } }))}
              >
                {t(MODE_LABEL[m])}
              </button>
            ))}
          </div>
          <p className="kl-muted kl-small kl-mode-hint">{t(`${MODE_LABEL[profile.settings.mode]}Hint`)}</p>
          <div className="kl-home-actions">
            <button className="kl-btn kl-btn-primary kl-btn-big" onClick={onPlay} autoFocus data-testid="continue">
              {t("continueLearning")}
            </button>
            <button className="kl-btn" onClick={onSpeedTest} data-testid="speed-test">
              {t("speedTest")}
            </button>
          </div>
          <p className="kl-muted kl-small">
            {next ? t("nextKeys", { keys: next.map((c) => keyLabel(c, t)).join(" ") }) : t("allKeys")}
            {last && last.cpm !== null && (
              <> · {t("lastSession", { acc: formatPercent(last.accuracy, profile.settings.uiLanguage), cpm: last.cpm })}</>
            )}
          </p>
        </div>
      </section>
    </main>
  );
}
