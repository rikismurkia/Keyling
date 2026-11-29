import { useRef, useState } from "react";
import type { Profile, Settings } from "../../core/storage/model";
import { exportSave, importSave } from "../../core/storage/storage";
import { translator } from "../../i18n/strings";
import { getState, replaceAll, updateProfile } from "../store";
import { LearningChoices } from "./Onboarding";
import { checkCompatibility } from "../../core/languages/compat";
import { getLayout } from "../../core/layouts/layouts";
import { getLanguage } from "../../core/languages/languages";

export const MODE_LABEL = { learning: "modeLearning", calm: "modeCalm", challenge: "modeChallenge" } as const;

export function SettingsScreen({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [settings, setSettings] = useState<Settings>(profile.settings);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const t = translator(settings.uiLanguage);
  const compat = checkCompatibility(getLayout(settings.layoutId), getLanguage(settings.exerciseLanguage));

  const apply = (s: Settings) => {
    setSettings(s);
    const ok = checkCompatibility(getLayout(s.layoutId), getLanguage(s.exerciseLanguage)).ok;
    if (ok) updateProfile(profile.id, (p) => ({ ...p, settings: s }));
  };

  const doExport = () => {
    const blob = new Blob([exportSave(getState())], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `keyling-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const doImport = async (file: File) => {
    const data = importSave(await file.text());
    if (!data) return setMessage(t("importFailed"));
    replaceAll(data);
    setMessage(t("importDone"));
  };

  const toggle = (key: "showKeyboard" | "showHands" | "sound" | "showRewards") => (
    <label className="kl-switch">
      <input type="checkbox" checked={settings[key]} onChange={(e) => apply({ ...settings, [key]: e.target.checked })} />
      <span>{t(key)}</span>
    </label>
  );

  return (
    <main className="kl-page">
      <div className="kl-card kl-card-wide">
        <h1>{t("settingsTitle")}</h1>
        <fieldset className="kl-field">
          <legend>{t("uiLanguage")}</legend>
          <div className="kl-segmented">
            {(["lt", "en"] as const).map((l) => (
              <button type="button" key={l} aria-pressed={settings.uiLanguage === l} onClick={() => apply({ ...settings, uiLanguage: l })}>
                {l === "lt" ? "Lietuvių" : "English"}
              </button>
            ))}
          </div>
        </fieldset>
        <LearningChoices t={t} settings={settings} onChange={apply} />
        <p className="kl-muted kl-small">{t("layoutProgressNote")}</p>
        <fieldset className="kl-field">
          <legend>{t("mode")}</legend>
          <div className="kl-options">
            {(["learning", "calm", "challenge"] as const).map((m) => (
              <label key={m} className="kl-option">
                <input type="radio" name="mode" checked={settings.mode === m} onChange={() => apply({ ...settings, mode: m })} />
                <span>
                  <strong>{t(MODE_LABEL[m])}</strong>
                  <small>{t(`${MODE_LABEL[m]}Hint` as never)}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="kl-field">
          {toggle("showKeyboard")}
          {toggle("showHands")}
          {toggle("sound")}
          {toggle("showRewards")}
        </fieldset>
        <fieldset className="kl-field">
          <legend>{t("reducedMotion")}</legend>
          <div className="kl-segmented">
            {(["system", "on", "off"] as const).map((m) => (
              <button type="button" key={m} aria-pressed={settings.reducedMotion === m} onClick={() => apply({ ...settings, reducedMotion: m })}>
                {t(m === "system" ? "motionSystem" : m === "on" ? "motionOn" : "motionOff")}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset className="kl-field">
          <legend>{t("progressData")}</legend>
          <div className="kl-card-actions kl-left">
            <button type="button" className="kl-btn" onClick={doExport}>{t("exportProgress")}</button>
            <button type="button" className="kl-btn" onClick={() => fileRef.current?.click()}>{t("importProgress")}</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void doImport(e.target.files[0])} />
          </div>
          {message && <p role="status">{message}</p>}
        </fieldset>
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary" onClick={onDone} disabled={!compat.ok}>{t("done")}</button>
        </div>
      </div>
    </main>
  );
}
