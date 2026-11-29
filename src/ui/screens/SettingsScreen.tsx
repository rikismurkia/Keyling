import { useRef, useState } from "react";
import { AVATARS, LOOKS, SESSION_MINUTES, type Profile, type SaveData, type Settings } from "../../core/storage/model";
import { PlayerCharacter } from "../../scene/Characters";
import { exportSave, importSave } from "../../core/storage/storage";
import { translator } from "../../i18n/strings";
import { deleteProfile, getState, replaceAll, updateProfile } from "../store";
import { LearningChoices } from "./Onboarding";
import { checkCompatibility } from "../../core/languages/compat";
import { getLayout } from "../../core/layouts/layouts";
import { getLanguage } from "../../core/languages/languages";

export const MODE_LABEL = { learning: "modeLearning", calm: "modeCalm", challenge: "modeChallenge" } as const;

export function SettingsScreen({ profile, onDone }: { profile: Profile; onDone: () => void }) {
  const [settings, setSettings] = useState<Settings>(profile.settings);
  const [message, setMessage] = useState<string | null>(null);
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState(profile.avatar);
  const [confirmDelete, setConfirmDelete] = useState(false);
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

  // Importing replaces every profile on this device, so it asks first.
  const [pendingImport, setPendingImport] = useState<SaveData | null>(null);
  const doImport = async (file: File) => {
    const data = importSave(await file.text());
    if (fileRef.current) fileRef.current.value = "";
    if (!data) return setMessage(t("importFailed"));
    setMessage(null);
    setPendingImport(data);
  };
  const confirmImport = () => {
    if (!pendingImport) return;
    replaceAll(pendingImport);
    setPendingImport(null);
    setMessage(t("importDone"));
  };

  const toggle = (key: "showKeyboard" | "showHands" | "sound" | "showRewards" | "largeText") => (
    <label className="kl-switch">
      <input type="checkbox" checked={settings[key]} onChange={(e) => apply({ ...settings, [key]: e.target.checked })} />
      <span>{t(key)}</span>
    </label>
  );

  return (
    <main className="kl-page">
      <div className="kl-card kl-card-wide">
        <h1>{t("settingsTitle")}</h1>
        <fieldset className="kl-field" data-testid="profile-section">
          <legend>{t("profileSection")}</legend>
          <label className="kl-field">
            <span>{t("yourName")}</span>
            <input
              className="kl-input"
              value={name}
              maxLength={24}
              onChange={(e) => {
                setName(e.target.value);
                const v = e.target.value.trim();
                if (v) updateProfile(profile.id, (p) => ({ ...p, name: v }));
              }}
            />
          </label>
          <div className="kl-avatars" role="group" aria-label={t("chooseAvatar")}>
            {AVATARS.map((a) => (
              <button
                type="button"
                key={a}
                className="kl-avatar"
                aria-pressed={avatar === a}
                onClick={() => {
                  setAvatar(a);
                  updateProfile(profile.id, (p) => ({ ...p, avatar: a }));
                }}
              >
                <PlayerCharacter avatar={a} mood="idle" size={48} />
                <span>{t(`avatar_${a}`)}</span>
              </button>
            ))}
          </div>
          {!confirmDelete ? (
            <div className="kl-card-actions kl-left">
              <button type="button" className="kl-btn kl-btn-danger" onClick={() => setConfirmDelete(true)}>{t("deleteProfile")}</button>
            </div>
          ) : (
            <div className="kl-confirm" role="alertdialog" aria-labelledby="del-q">
              <p id="del-q">{t("deleteProfileConfirm", { name: profile.name })}</p>
              <p className="kl-muted kl-small">{t("deleteProfileHint")}</p>
              <div className="kl-card-actions kl-left">
                <button type="button" className="kl-btn kl-btn-danger" onClick={() => { deleteProfile(profile.id); onDone(); }}>{t("deleteProfileYes")}</button>
                <button type="button" className="kl-btn" onClick={() => setConfirmDelete(false)} autoFocus>{t("deleteProfileNo")}</button>
              </div>
            </div>
          )}
        </fieldset>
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
          {toggle("largeText")}
        </fieldset>
        <fieldset className="kl-field">
          <legend>{t("look")}</legend>
          <div className="kl-options">
            {LOOKS.map((l) => (
              <label key={l} className="kl-option">
                <input type="radio" name="look" checked={settings.look === l} onChange={() => apply({ ...settings, look: l })} data-testid={`look-${l}`} />
                <span>
                  <strong>{t(`look_${l}`)}</strong>
                  <small>{t(`look_${l}Hint`)}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="kl-field">
          <legend>{t("sessionLength")}</legend>
          <div className="kl-segmented">
            {SESSION_MINUTES.map((m) => (
              <button type="button" key={m} aria-pressed={settings.sessionMinutes === m} onClick={() => apply({ ...settings, sessionMinutes: m })}>
                {t("minutesShort", { n: m })}
              </button>
            ))}
          </div>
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
          {pendingImport && (
            <div className="kl-confirm" role="alertdialog" aria-labelledby="imp-q" data-testid="import-confirm">
              <p id="imp-q">{t("importConfirm", { n: pendingImport.profiles.length, names: pendingImport.profiles.map((p) => p.name).join(", ") })}</p>
              <div className="kl-card-actions kl-left">
                <button type="button" className="kl-btn kl-btn-danger" onClick={confirmImport}>{t("importYes")}</button>
                <button type="button" className="kl-btn" onClick={() => setPendingImport(null)} autoFocus>{t("deleteProfileNo")}</button>
              </div>
            </div>
          )}
          <p role="status" className="kl-status">{message}</p>
        </fieldset>
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary" onClick={onDone} disabled={!compat.ok}>{t("done")}</button>
        </div>
      </div>
    </main>
  );
}
