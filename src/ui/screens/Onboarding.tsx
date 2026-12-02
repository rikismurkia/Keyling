import { useEffect, useState } from "react";
import { checkCompatibility } from "../../core/languages/compat";
import { getLanguage } from "../../core/languages/languages";
import { getLayout, layoutForLanguage, layoutsFor } from "../../core/layouts/layouts";
import { KeyboardIcon } from "../icons";
import { LEARNING_CONFIG, type Pace } from "../../core/learning/config";
import { audienceDefaults, AVATARS, type Audience, type Avatar, type ExerciseLanguageId, type Look, type Settings, type UiLanguage } from "../../core/storage/model";
import { PlayerCharacter } from "../../scene/Characters";
import { translator } from "../../i18n/strings";
import { createProfile, getState, newProfileSettings, setDeviceLanguage } from "../store";

export function Onboarding({ onCancel, onLook }: { onCancel?: () => void; onLook?: (look: Look | null) => void }) {
  const [ui, setUi] = useState<UiLanguage>(getState().deviceUiLanguage);
  const t = translator(ui);
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<Avatar>("fox");
  const [settings, setSettings] = useState<Settings>({ ...newProfileSettings(ui), ...audienceDefaults("teen") });
  const [check, setCheck] = useState(false);
  const [audience, setAudience] = useState<Audience>("teen");
  const chooseAudience = (a: Audience) => {
    setAudience(a);
    setSettings((s) => ({ ...s, ...audienceDefaults(a) }));
  };
  // Show the chosen style at once: theme and avatars change with the audience.
  useEffect(() => {
    onLook?.(settings.look);
    return () => onLook?.(null);
  }, [settings.look, onLook]);

  const chooseUi = (lang: UiLanguage) => {
    setUi(lang);
    setDeviceLanguage(lang);
    setSettings((s) => ({ ...newProfileSettings(lang), pace: s.pace, sessionMinutes: s.sessionMinutes, largeText: s.largeText, look: s.look, uiLanguage: lang }));
  };

  const compat = checkCompatibility(getLayout(settings.layoutId), getLanguage(settings.exerciseLanguage));

  return (
    <main className="kl-page kl-onboarding">
      <div className="kl-card kl-card-wide">
        <div className="kl-brand">
          <span className="kl-logo" aria-hidden="true">K</span>
          <div>
            <h1>{t("welcomeTitle")}</h1>
            <p className="kl-muted">{t("welcomeText")}</p>
          </div>
        </div>

        {step === 1 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (name.trim()) setStep(2);
            }}
          >
            <fieldset className="kl-field">
              <legend>{t("chooseUiLanguage")}</legend>
              <div className="kl-segmented">
                {(["lt", "en"] as const).map((l) => (
                  <button type="button" key={l} aria-pressed={ui === l} onClick={() => chooseUi(l)}>
                    {l === "lt" ? "Lietuvių" : "English"}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset className="kl-field">
              <legend>{t("audience")}</legend>
              <div className="kl-segmented">
                {(["child", "teen", "adult"] as const).map((a) => (
                  <button type="button" key={a} aria-pressed={audience === a} onClick={() => chooseAudience(a)} data-testid={`audience-${a}`}>
                    {t(`audience_${a}`)}
                  </button>
                ))}
              </div>
              <p className="kl-muted kl-small">{t("audienceHint")}</p>
            </fieldset>
            <label className="kl-field">
              <span>{t("yourName")}</span>
              <input
                className="kl-input"
                value={name}
                maxLength={24}
                placeholder={t("namePlaceholder")}
                onChange={(e) => setName(e.target.value)}
                autoFocus
              />
            </label>
            <fieldset className="kl-field">
              <legend>{t("chooseAvatar")}</legend>
              <div className="kl-avatars">
                {AVATARS.map((a) => (
                  <button type="button" key={a} className="kl-avatar" aria-pressed={avatar === a} onClick={() => setAvatar(a)}>
                    <PlayerCharacter avatar={a} mood="idle" size={56} />
                    <span>{t(`avatar_${a}`)}</span>
                  </button>
                ))}
              </div>
            </fieldset>
            <div className="kl-card-actions">
              {onCancel && (
                <button type="button" className="kl-btn" onClick={onCancel}>
                  {t("back")}
                </button>
              )}
              <button type="submit" className="kl-btn kl-btn-primary" disabled={!name.trim()}>
                {t("next")}
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (compat.ok) createProfile(name.trim(), avatar, { ...settings, uiLanguage: ui }, check);
            }}
          >
            <LearningChoices t={t} settings={settings} onChange={setSettings} />
            <fieldset className="kl-field">
              <legend>{t("startChoice")}</legend>
              <div className="kl-options">
                <label className="kl-option">
                  <input type="radio" name="start" checked={!check} onChange={() => setCheck(false)} />
                  <span><strong>{t("startFresh")}</strong></span>
                </label>
                <label className="kl-option">
                  <input type="radio" name="start" checked={check} onChange={() => setCheck(true)} />
                  <span><strong>{t("startCheck")}</strong></span>
                </label>
              </div>
            </fieldset>
            <div className="kl-card-actions">
              <button type="button" className="kl-btn" onClick={() => setStep(1)}>
                {t("back")}
              </button>
              <button type="submit" className="kl-btn kl-btn-primary" disabled={!compat.ok}>
                {t("start")}
              </button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

const PACE_LABEL = { gentle: "paceGentle", calm: "paceCalm", steady: "paceSteady", swift: "paceSwift" } as const;

/** Exercise language, layout and pace: shared by onboarding and settings. */
export function LearningChoices({ t, settings, onChange }: { t: ReturnType<typeof translator>; settings: Settings; onChange: (s: Settings) => void }) {
  const layout = getLayout(settings.layoutId);
  const compat = checkCompatibility(layout, getLanguage(settings.exerciseLanguage));
  const layouts = layoutsFor(settings.exerciseLanguage);
  return (
    <>
      <fieldset className="kl-field">
        <legend>{t("exerciseLanguage")}</legend>
        <div className="kl-segmented" data-testid="exercise-language">
          {(["lt", "en"] as ExerciseLanguageId[]).map((l) => (
            <button
              type="button"
              key={l}
              aria-pressed={settings.exerciseLanguage === l}
              // The layout follows the language: Lithuanian exercises never run on a US layout, nor the reverse.
              onClick={() => onChange({ ...settings, exerciseLanguage: l, layoutId: layoutForLanguage(l, settings.layoutId) })}
            >
              {l === "lt" ? t("langLt") : t("langEn")}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="kl-field">
        <legend>{t("keyboardLayout")}</legend>
        {layouts.length > 1 ? (
          <div className="kl-options">
            {layouts.map((l) => (
              <label key={l.id} className="kl-option">
                <input type="radio" name="layout" checked={settings.layoutId === l.id} onChange={() => onChange({ ...settings, layoutId: l.id })} />
                <span>
                  <strong>{l.name}</strong>
                  <small>{l.variant}</small>
                </span>
              </label>
            ))}
          </div>
        ) : (
          <div className="kl-layout-chip" data-testid="layout-chip">
            <KeyboardIcon />
            <span>
              <strong>{layout.name}</strong>
              <small>{layout.variant}</small>
            </span>
          </div>
        )}
        <p className="kl-muted kl-small">{t("layoutFollowsLanguage")}</p>
        {!compat.ok && (
          <div className="kl-notice" role="status">
            <p>{t("incompatible", { chars: compat.missing.join(" ") })}</p>
          </div>
        )}
      </fieldset>
      <fieldset className="kl-field">
        <legend>{t("pace")}</legend>
        <div className="kl-segmented">
          {(Object.keys(LEARNING_CONFIG.paces) as Pace[]).map((p) => (
            <button type="button" key={p} aria-pressed={settings.pace === p} onClick={() => onChange({ ...settings, pace: p })}>
              {t(PACE_LABEL[p])}
            </button>
          ))}
        </div>
        <p className="kl-muted kl-small">
          {t("paceHint", { cpm: LEARNING_CONFIG.paces[settings.pace], wpm: Math.round(LEARNING_CONFIG.paces[settings.pace] / 5) })}
        </p>
      </fieldset>
    </>
  );
}
