import { useCallback, useEffect, useState } from "react";
import type { SessionContent, SessionReport } from "../core/game/session";
import { translator, type StringKey } from "../i18n/strings";
import { GameScreen } from "./game/GameScreen";
import type { GameController } from "./game/controller";
import { Home } from "./screens/Home";
import { Intro } from "./screens/Intro";
import { Onboarding } from "./screens/Onboarding";
import { Placement } from "./screens/Placement";
import { Results } from "./screens/Results";
import { SettingsScreen } from "./screens/SettingsScreen";
import { Wardrobe } from "./screens/Wardrobe";
import { SpeedTestScreen } from "./screens/SpeedTestScreen";
import { StatsScreen } from "./screens/StatsScreen";
import { LeaderboardScreen } from "./screens/LeaderboardScreen";
import { activeProfile, updateProfile, useSave, useSaveOk } from "./store";
import { LookContext } from "../scene/Characters";
import { AppBar, type NavTarget } from "./AppBar";
import type { Look } from "../core/storage/model";

type Screen = "home" | "game" | "results" | "settings" | "newProfile" | "wardrobe" | "speedTest" | "stats" | "leaderboard";

const SCREEN_TITLE: Record<Screen, StringKey | null> = {
  home: null, game: "continueLearning", results: "sessionDone", settings: "settingsTitle", newProfile: null,
  wardrobe: "wardrobeTitle", speedTest: "speedTestTitle", stats: "statsTitle", leaderboard: "leaderboardTitle",
};

function usePrefersReducedMotion(): boolean {
  const query = "(prefers-reduced-motion: reduce)";
  const [v, setV] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const m = window.matchMedia?.(query);
    if (!m) return;
    const on = () => setV(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return v;
}

export function App() {
  const saveOk = useSaveOk();
  const ui = useSave().deviceUiLanguage;
  const p = activeProfile(useSave());
  const t = translator(p?.settings.uiLanguage ?? ui);
  return (
    <>
      <Screens />
      {!saveOk && (
        <div className="kl-banner kl-banner-top" role="alert" data-testid="save-failed">
          <span>{t("saveFailed")}</span>
        </div>
      )}
    </>
  );
}

function Screens() {
  // While a profile is being created the page already wears the look being chosen.
  const [previewLook, setPreviewLook] = useState<Look | null>(null);
  const save = useSave();
  const profile = activeProfile(save);
  const [screen, setScreen] = useState<Screen>("home");
  const [report, setReport] = useState<SessionReport | null>(null);
  const [sessionEarned, setSessionEarned] = useState<string[]>([]);
  const [gameKey, setGameKey] = useState(0);
  const [content, setContent] = useState<SessionContent>("keys");
  const play = (c: SessionContent) => {
    setContent(c);
    setGameKey((k) => k + 1);
    setScreen("game");
  };
  const systemReduced = usePrefersReducedMotion();
  const ui = profile?.settings.uiLanguage ?? save.deviceUiLanguage;
  const t = translator(ui);
  const pref = profile?.settings.reducedMotion ?? "system";
  const reducedMotion = pref === "on" || (pref === "system" && systemReduced);

  const largeText = profile?.settings.largeText ?? false;
  const onboarding = !profile || screen === "newProfile";
  const look = (onboarding ? previewLook : null) ?? profile?.settings.look ?? "bold";

  useEffect(() => {
    document.documentElement.lang = ui;
    document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
    document.documentElement.dataset.text = largeText ? "large" : "normal";
    document.documentElement.dataset.look = look;
  }, [ui, reducedMotion, largeText, look]);

  // The tab title follows the screen, so screen readers and the history say where you are.
  const titleKey = !profile || screen === "newProfile" ? null : SCREEN_TITLE[screen];
  useEffect(() => {
    document.title = titleKey ? `${t(titleKey)} · Keyling` : "Keyling";
  });

  // Esc leaves the read-only screens (the game uses Esc for pause).
  useEffect(() => {
    if (!["stats", "leaderboard", "wardrobe"].includes(screen)) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setScreen("home");
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen]);

  const onResults = useCallback((c: GameController) => {
    setReport(c.view.report);
    setSessionEarned(c.sessionEarned);
    setScreen("results");
  }, []);

  const navScreens: Screen[] = ["home", "stats", "leaderboard", "wardrobe", "settings", "speedTest"];
  const showBar = !!profile && !onboarding && profile.introDone && !profile.placementPending && navScreens.includes(screen);
  const current: NavTarget | null = screen === "speedTest" ? "leaderboard" : navScreens.includes(screen) ? (screen as NavTarget) : null;

  return (
    <LookContext.Provider value={look}>
      {showBar && profile && (
        <AppBar
          profile={profile}
          profiles={save.profiles}
          current={current}
          t={t}
          onNavigate={(to) => setScreen(to)}
          onNewProfile={() => setScreen("newProfile")}
        />
      )}
      {body()}
    </LookContext.Provider>
  );

  function body() {
  if (!profile || screen === "newProfile") {
    return <Onboarding onLook={setPreviewLook} onCancel={profile ? () => setScreen("home") : undefined} key={save.profiles.length} />;
  }

  if (!profile.introDone) {
    return (
      <Intro
        profile={profile}
        t={t}
        onStart={() => {
          updateProfile(profile.id, (p) => ({ ...p, introDone: true }));
          if (!profile.placementPending) play("keys");
        }}
      />
    );
  }

  if (profile.placementPending) {
    return <Placement key={profile.id} profile={profile} t={t} onDone={() => play("keys")} />;
  }

  switch (screen) {
    case "game":
      return <GameScreen key={`${profile.id}-${gameKey}`} profile={profile} content={content} t={t} reducedMotion={reducedMotion} onExit={() => setScreen("home")} onResults={onResults} />;
    case "results":
      return report ? (
        <Results
          report={report}
          earned={sessionEarned}
          profile={profile}
          t={t}
          onHome={() => setScreen("home")}
          onAgain={() => play(content)}
        />
      ) : null;
    case "speedTest":
      return <SpeedTestScreen key={profile.id} profile={profile} t={t} onDone={() => setScreen("home")} />;
    case "stats":
      return <StatsScreen profile={profile} t={t} onDone={() => setScreen("home")} />;
    case "leaderboard":
      return <LeaderboardScreen profile={profile} t={t} onDone={() => setScreen("home")} onTest={() => setScreen("speedTest")} />;
    case "wardrobe":
      return <Wardrobe profile={profile} t={t} onDone={() => setScreen("home")} />;
    case "settings":
      return <SettingsScreen key={profile.id} profile={profile} onDone={() => setScreen("home")} />;
    default:
      return (
        <Home
          profile={profile}
          t={t}
          onPlay={() => play("keys")}
          onSentences={() => play("sentences")}
          onSpeedTest={() => setScreen("speedTest")}
        />
      );
  }
}
}
