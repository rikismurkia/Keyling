import { useCallback, useEffect, useState } from "react";
import type { SessionReport } from "../core/game/session";
import { translator } from "../i18n/strings";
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
import { activeProfile, updateProfile, useSave } from "./store";

type Screen = "home" | "game" | "results" | "settings" | "newProfile" | "wardrobe" | "speedTest" | "stats" | "leaderboard";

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
  const save = useSave();
  const profile = activeProfile(save);
  const [screen, setScreen] = useState<Screen>("home");
  const [report, setReport] = useState<SessionReport | null>(null);
  const [sessionEarned, setSessionEarned] = useState<string[]>([]);
  const [gameKey, setGameKey] = useState(0);
  const systemReduced = usePrefersReducedMotion();
  const ui = profile?.settings.uiLanguage ?? save.deviceUiLanguage;
  const t = translator(ui);
  const pref = profile?.settings.reducedMotion ?? "system";
  const reducedMotion = pref === "on" || (pref === "system" && systemReduced);

  useEffect(() => {
    document.documentElement.lang = ui;
    document.documentElement.dataset.motion = reducedMotion ? "reduced" : "full";
  }, [ui, reducedMotion]);

  const onResults = useCallback((c: GameController) => {
    setReport(c.view.report);
    setSessionEarned(c.sessionEarned);
    setScreen("results");
  }, []);

  if (!profile || screen === "newProfile") {
    return <Onboarding onCancel={profile ? () => setScreen("home") : undefined} key={save.profiles.length} />;
  }

  if (!profile.introDone) {
    return (
      <Intro
        profile={profile}
        t={t}
        onStart={() => {
          updateProfile(profile.id, (p) => ({ ...p, introDone: true }));
          if (!profile.placementPending) {
            setGameKey((k) => k + 1);
            setScreen("game");
          }
        }}
      />
    );
  }

  if (profile.placementPending) {
    return <Placement key={profile.id} profile={profile} t={t} onDone={() => { setGameKey((k) => k + 1); setScreen("game"); }} />;
  }

  switch (screen) {
    case "game":
      return <GameScreen key={`${profile.id}-${gameKey}`} profile={profile} t={t} reducedMotion={reducedMotion} onExit={() => setScreen("home")} onResults={onResults} />;
    case "results":
      return report ? (
        <Results
          report={report}
          earned={sessionEarned}
          profile={profile}
          t={t}
          onHome={() => setScreen("home")}
          onAgain={() => {
            setGameKey((k) => k + 1);
            setScreen("game");
          }}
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
      return <SettingsScreen profile={profile} onDone={() => setScreen("home")} />;
    default:
      return (
        <Home
          profile={profile}
          t={t}
          onPlay={() => {
            setGameKey((k) => k + 1);
            setScreen("game");
          }}
          onSettings={() => setScreen("settings")}
          onWardrobe={() => setScreen("wardrobe")}
          onSpeedTest={() => setScreen("speedTest")}
          onStats={() => setScreen("stats")}
          onLeaderboard={() => setScreen("leaderboard")}
          onNewProfile={() => setScreen("newProfile")}
        />
      );
  }
}
