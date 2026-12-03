import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { quietLook, type Profile } from "../../core/storage/model";
import { Backdrop, biomeFor, sceneStyle, type BiomeId } from "../../scene/Backdrop";
import { Monster, PlayerCharacter, type MonsterMood, type PlayerMood } from "../../scene/Characters";
import { Hands } from "../../scene/Hands";
import { VirtualKeyboard } from "../../scene/VirtualKeyboard";
import { formatPercent, keyLabel, type Translator } from "../../i18n/strings";
import { updateProfile } from "../store";
import { unlockLine } from "../unlockText";
import { findStroke } from "../../core/layouts/layouts";
import { GameController } from "./controller";
import { EarnedList } from "../screens/EarnedList";
import { SHIFT_TOKEN } from "../../core/exercise/generator";
import { Modal } from "../Modal";
import type { SessionContent } from "../../core/game/session";
import { KeyboardIcon, PauseIcon, SoundIcon } from "../icons";

const STEP = 84; // px between blocks
const GAP = 34; // extra px between chunks

function blockXs(blocks: { gapBefore: boolean }[]): number[] {
  const xs: number[] = [];
  let x = 0;
  blocks.forEach((b, i) => {
    if (i > 0) x += STEP + (b.gapBefore ? GAP : 0);
    xs.push(x);
  });
  return xs;
}

interface Props {
  profile: Profile;
  content?: SessionContent;
  t: Translator;
  reducedMotion: boolean;
  onExit: (reportShown: boolean) => void;
  onResults: (c: GameController) => void;
}

export function GameScreen({ profile, content = "keys", t, reducedMotion, onExit, onResults }: Props) {
  const controller = useMemo(() => new GameController(profile, content), []); // eslint-disable-line react-hooks/exhaustive-deps
  const view = useSyncExternalStore(
    (cb) => controller.subscribe(cb),
    () => controller.view,
  );
  const s = profile.settings;
  const areaRef = useRef<HTMLDivElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLDivElement>(null);
  const monsterRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const [, forceRender] = useState(0);
  const [monsterMood, setMonsterMood] = useState<MonsterMood>(s.mode === "calm" ? "stroll" : "chasing");
  const moodRef = useRef(monsterMood);
  const xs = useMemo(() => blockXs(view.blocks), [view.blocks]);
  const xsRef = useRef(xs);
  xsRef.current = xs;
  const biome = biomeFor(view.segmentNo);
  const [leavingBiome, setLeavingBiome] = useState<BiomeId | null>(null);
  const prevBiome = useRef(biome);
  useEffect(() => {
    if (prevBiome.current === biome) return;
    setLeavingBiome(prevBiome.current);
    prevBiome.current = biome;
    const id = window.setTimeout(() => setLeavingBiome(null), 1600);
    return () => window.clearTimeout(id);
  }, [biome]);
  const indexRef = useRef(view.index);
  indexRef.current = view.index;
  // Parallax layers, looked up when the landscape changes instead of every frame.
  const layersRef = useRef<HTMLElement[]>([]);
  useEffect(() => {
    layersRef.current = [...(sceneRef.current?.querySelectorAll<HTMLElement>(".kl-layer") ?? [])];
  }, [biome, leavingBiome]);
  // Feedback, toasts and the full-bar shake are timed: render again when each one runs out.
  useEffect(() => {
    const ids = [700, 900, 1200, 1800].map((ms) => window.setTimeout(() => forceRender((n) => n + 1), ms + 20));
    return () => ids.forEach((id) => window.clearTimeout(id));
  }, [view.feedback?.at, view.caughtAt, view.meterFullAt]);

  // Results screen when the session ends.
  useEffect(() => {
    if (view.phase === "done") onResults(controller);
  }, [view.phase, controller, onResults]);

  // Focus the play area so typing works immediately.
  useEffect(() => {
    if (view.phase === "playing") areaRef.current?.focus({ preventScroll: true });
  }, [view.phase]);

  // Pause when the tab is hidden or the window loses focus.
  useEffect(() => {
    const onVis = () => document.hidden && controller.pause("blur");
    const onBlur = () => controller.pause("blur");
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("blur", onBlur);
    };
  }, [controller]);

  // Animation loop: frame-rate independent, positions written straight to the DOM.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let cam = 0;
    let playerX = -STEP * 0.9;
    let first = true;
    const loop = (now: number) => {
      const dt = Math.min(64, now - last) / 1000;
      last = now;
      controller.tick(now);
      const xsNow = xsRef.current;
      const idx = indexRef.current;
      const targetBlockX = xsNow[Math.min(idx, xsNow.length - 1)] ?? 0;
      const wantPlayer = (idx >= xsNow.length ? targetBlockX + STEP : targetBlockX) - STEP * 0.95;
      const k = reducedMotion ? 1 : Math.min(1, dt * 14);
      playerX = first ? wantPlayer : playerX + (wantPlayer - playerX) * k;
      const width = sceneRef.current?.clientWidth ?? 800;
      const wantCam = playerX - width * 0.42;
      cam = first ? wantCam : cam + (wantCam - cam) * (reducedMotion ? 1 : Math.min(1, dt * 6));
      first = false;
      const gap = controller.monster.gap;
      const monsterX = playerX - 95 - Math.max(0, Math.min(gap, 8)) * 40;
      if (worldRef.current) worldRef.current.style.transform = `translate3d(${-cam}px,0,0)`;
      if (playerRef.current) {
        playerRef.current.style.transform = `translate3d(${playerX - cam - 46}px,0,0)`;
        const walking = Math.abs(wantPlayer - playerX) > 3 ? "1" : "0";
        if (playerRef.current.dataset.walking !== walking) playerRef.current.dataset.walking = walking;
      }
      // Keep the monster at least half in view so the chase stays readable.
      if (monsterRef.current) monsterRef.current.style.transform = `translate3d(${Math.max(-30, monsterX - cam - 60)}px,0,0)`;
      for (const el of layersRef.current) {
        const rate = Number(el.style.getPropertyValue("--rate")) || 0;
        el.style.transform = `translate3d(${-((cam * rate) % width)}px,0,0)`;
      }
      const mood: MonsterMood =
        s.mode === "calm" ? "stroll" : controller.monster.breather > 0 ? "bump" : gap < 2 ? "close" : gap > 8 ? "tired" : "chasing";
      if (mood !== moodRef.current) {
        moodRef.current = mood;
        setMonsterMood(mood);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [controller, reducedMotion, s.mode]);

  // Words follow the look too: reassuring for the playful one, matter-of-fact for the minimal one.
  const lookSuffix = s.look === "playful" ? "_playful" : quietLook(s.look) ? "_minimal" : "";
  const recentFeedback = view.feedback && performance.now() - view.feedback.at < 700 ? view.feedback : null;
  const playerMood: PlayerMood =
    view.caughtAt && performance.now() - view.caughtAt < 1200 ? "bumped" : recentFeedback?.kind === "wrong" ? "oops" : recentFeedback?.kind === "correct" ? "hop" : "idle";

  const current = view.blocks[view.index];
  const fingerText = view.target?.fingers[0] ? t(`finger_${view.target.fingers[0]}` as never) : "";
  const shiftNeeded = view.target?.modifiers.find((m) => m.startsWith("Shift"));
  const helpLevel = view.wrongStreak >= 3 ? 2 : view.wrongStreak >= 1 ? 1 : 0;
  // Fading help: highlight at once for new keys, after a hesitation for known ones.
  const assist = view.assist;
  const sinceBlock = performance.now() - view.blockSince;
  const highlightOn = sinceBlock >= assist.delayMs;
  const showKeyboard = s.showKeyboard || helpLevel === 2;
  const showHands = (s.showHands && assist.showHands) || helpLevel === 2;

  useEffect(() => {
    if (highlightOn || view.phase !== "playing") return;
    const id = window.setTimeout(() => forceRender((n) => n + 1), assist.delayMs - sinceBlock + 20);
    return () => window.clearTimeout(id);
  });

  const toggle = (key: "sound" | "showKeyboard") => {
    updateProfile(profile.id, (p) => ({ ...p, settings: { ...p.settings, [key]: !p.settings[key] } }));
    // Give the keys back to the game: otherwise the next space would press this button again.
    areaRef.current?.focus({ preventScroll: true });
  };
  // New keys that sit on the AltGr level (digits on the Lithuanian numeric layout).
  const introAltGr = view.newKeys.some((c) => findStroke(controller.layout, c)?.level.startsWith("altgr"));
  const modalOpen = view.phase === "paused" || view.phase === "intro" || view.phase === "interlude";
  const inert = modalOpen ? ({ inert: "" } as object) : {};

  // Sentence mode: the whole current sentence as a reading line under the scene.
  const sentenceLine = useMemo(() => {
    if (content !== "sentences" || !current) return null;
    const id = current.sentence;
    const first = view.blocks.findIndex((b) => b.sentence === id && b.fromWord);
    const text = view.blocks.filter((b) => b.sentence === id && b.fromWord).map((b) => b.char);
    return { text, at: Math.max(0, view.index - first) };
  }, [content, current, view.blocks, view.index]);

  const visible = view.blocks
    .map((b, i) => ({ b, i }))
    .filter(({ i }) => i >= view.index - 2 && i <= view.index + 16);

  return (
    <div className="kl-game">
      <header className="kl-hud" {...inert}>
        <div
          className="kl-hud-progress"
          role="progressbar"
          aria-label={t("progress")}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(view.segmentProgress * 100)}
        >
          <div style={{ width: `${Math.round(view.segmentProgress * 100)}%` }} />
        </div>
        <div
          className={`kl-hud-mistakes ${view.mistakes >= 0.7 ? "is-high" : ""} ${view.meterFullAt && performance.now() - view.meterFullAt < 900 ? "is-full" : ""}`}
          role="meter"
          aria-label={t("mistakesBar")}
          aria-valuemin={0}
          aria-valuemax={controller.meter.capacity}
          aria-valuenow={Math.round(view.mistakes * controller.meter.capacity)}
          title={t("mistakesBar")}
          data-testid="mistake-bar"
        >
          <span className="kl-hud-mistakes-icon" aria-hidden="true">✕</span>
          <div className="kl-hud-mistakes-track">
            <div style={{ width: `${Math.round(view.mistakes * 100)}%` }} />
          </div>
        </div>
        <span className="kl-hud-acc">
          {t("accuracy")} {formatPercent(view.accuracy, s.uiLanguage)}
        </span>
        <div className="kl-hud-buttons">
          <button className="kl-icon-btn" onClick={() => toggle("sound")} aria-pressed={s.sound} aria-label={s.sound ? t("soundOn") : t("soundOff")} title={s.sound ? t("soundOn") : t("soundOff")}>
            <SoundIcon on={s.sound} />
          </button>
          <button className="kl-icon-btn" onClick={() => toggle("showKeyboard")} aria-pressed={s.showKeyboard} aria-label={s.showKeyboard ? t("keyboardHide") : t("keyboardShow")} title={s.showKeyboard ? t("keyboardHide") : t("keyboardShow")}>
            <KeyboardIcon />
          </button>
          <button className="kl-icon-btn" onClick={() => controller.pause("user")} aria-label={t("pause")} title={`${t("pause")} (Esc)`}>
            <PauseIcon />
          </button>
        </div>
      </header>

      <div
        ref={areaRef}
        className="kl-play"
        tabIndex={0}
        data-testid="play-area"
        aria-label={current ? t("pressKey", { key: keyLabel(current.char, t) }) : t("segmentDone")}
        onKeyDown={(e) => {
          if (controller.keydown(e.nativeEvent) === "handled") e.preventDefault();
        }}
        onKeyUp={(e) => controller.keyup(e.nativeEvent)}
        onPaste={(e) => e.preventDefault()}
        onBlur={(e) => {
          // Clicking a HUD button is fine; leaving the game area pauses.
          if (!e.currentTarget.parentElement?.contains(e.relatedTarget as Node)) controller.blur();
        }}
        onCompositionEnd={(e) => controller.composition(e.data)}
        {...inert}
      >
        <div
          className="kl-scene"
          ref={sceneRef}
          style={sceneStyle(biome)}
          data-biome={biome}
          data-testid="scene"
          data-threat={monsterMood === "close" ? "close" : "far"}
          data-caught={view.caughtAt && performance.now() - view.caughtAt < 700 ? "true" : undefined}
        >
          <Backdrop key={biome} biome={biome} />
          {leavingBiome && <Backdrop key={`old-${leavingBiome}`} biome={leavingBiome} leaving />}
          <div className="kl-ground" />
          <div className="kl-world" ref={worldRef}>
            {visible.map(({ b, i }) => (
              <div
                key={`${view.segmentNo}-${i}`}
                className={[
                  "kl-block",
                  b.char === " " ? "is-space" : "",
                  i < view.index ? "is-gone" : "",
                  i === view.index ? "is-current" : "",
                  i === view.index && recentFeedback?.kind === "wrong" ? "is-wrong" : "",
                  i > view.index + 5 ? "is-far" : "",
                ].join(" ")}
                style={{ left: xs[i] }}
                aria-hidden="true"
              >
                <span>{b.char === " " ? "␣" : b.char}</span>
              </div>
            ))}
          </div>
          <div className="kl-actor kl-actor-monster" ref={monsterRef}>
            <Monster mood={monsterMood} variant={s.showRewards ? profile.rewards.equipped.monster : null} />
          </div>
          <div className="kl-actor kl-actor-player" ref={playerRef}>
            <PlayerCharacter
              avatar={profile.avatar}
              mood={playerMood}
              size={92}
              hat={s.showRewards ? profile.rewards.equipped.hat : null}
              palette={s.showRewards ? profile.rewards.equipped.palette : null}
              key={view.index % 2}
            />
          </div>

          {view.newKeys.length > 0 && view.index < 6 && (
            <div className="kl-toast">{t("newKeyHint", { key: view.newKeys.map((c) => keyLabel(c, t)).join(" ") })}</div>
          )}
          {view.focus && view.newKeys.length === 0 && view.index < 4 && view.segmentNo > 1 && (
            <div className="kl-toast">{t("focusHint", { key: keyLabel(view.focus, t) })}</div>
          )}
          {view.caughtAt && performance.now() - view.caughtAt < 1800 && (
            <div className="kl-toast kl-toast-soft">{t(`${view.meterFullAt === view.caughtAt ? "meterFull" : "caught"}${lookSuffix}`)}</div>
          )}
        </div>

        {content === "sentences" && (
          <p className="kl-sentence" data-testid="sentence-line" aria-hidden="true">
            {sentenceLine && (
              <>
                <span className="is-done">{sentenceLine.text.slice(0, sentenceLine.at).join("")}</span>
                <span className="is-current">{sentenceLine.text[sentenceLine.at] ?? ""}</span>
                <span>{sentenceLine.text.slice(sentenceLine.at + 1).join("")}</span>
              </>
            )}
          </p>
        )}
        <div className={`kl-hint ${helpLevel ? `help-${helpLevel}` : ""}`} aria-live="off">
          {current && (
            <>
              <span className="kl-hint-key">{keyLabel(current.char, t)}</span>
              <span className="kl-hint-finger" data-testid="finger-hint">
                {highlightOn && fingerText}
                {highlightOn && shiftNeeded && ` ${t("withShift", { side: shiftNeeded === "ShiftLeft" ? t("shiftLeft") : t("shiftRight") })}`}
                {highlightOn && view.target?.modifiers.includes("AltRight") && ` ${t("withAltGr")}`}
              </span>
              {recentFeedback?.kind === "wrong" && recentFeedback.capsLock && <span className="kl-hint-warn">{t("capsLock")}</span>}
            </>
          )}
        </div>

        {/* Fixed slots: help appearing or fading never moves anything else. */}
        <div className="kl-guide">
          <div className={`kl-guide-slot kl-guide-keys ${showKeyboard ? "" : "is-hidden"}`} aria-hidden={!showKeyboard}>
            <VirtualKeyboard
              layout={controller.layout}
              targetCode={highlightOn ? (view.target?.code ?? null) : null}
              modifierCodes={highlightOn ? (view.target?.modifiers ?? []) : []}
              wrongCode={recentFeedback?.kind === "wrong" ? recentFeedback.wrongCode : null}
              emphasize={helpLevel > 0}
              unlocked={view.unlockedSet}
            />
          </div>
          <div className={`kl-guide-slot kl-guide-hands ${showHands ? "" : "is-hidden"}`} data-testid="hands-slot" aria-hidden={!showHands}>
            <Hands fingers={showHands && highlightOn ? (view.target?.fingers ?? []) : []} />
          </div>
        </div>
      </div>

      {view.mismatch && (
        <div className="kl-banner" role="status">
          <span>{t("layoutMismatch", { layout: controller.layout.name })}</span>
          <button className="kl-btn kl-btn-small" onClick={() => { controller.dismissMismatch(); areaRef.current?.focus(); }}>
            {t("dismiss")}
          </button>
        </div>
      )}

      {view.phase === "paused" && (
        <Modal labelledBy="pause-title" onEscape={() => controller.resume()}>
          <h2 id="pause-title">{t("paused")}</h2>
          <p>{view.pauseReason === "blur" ? t("clickToFocus") : t("pausedText")}</p>
          <div className="kl-card-actions">
            <button className="kl-btn kl-btn-primary" data-primary onClick={() => controller.resume()}>
              {t("resume")}
            </button>
            <button className="kl-btn" onClick={() => controller.endSession()}>
              {t("endSession")}
            </button>
          </div>
        </Modal>
      )}

      {view.phase === "intro" && (
        <Modal labelledBy="newkey-title" light cardClass="kl-newkey">
          <>
            <p className="kl-muted">{t("newKeyTitle")}</p>
            <h2 id="newkey-title" className="kl-newkey-chars">
              {view.newKeys.map((c) => (
                <span key={c}>{keyLabel(c, t)}</span>
              ))}
            </h2>
            {view.newKeys.map((c) => {
              if (c === SHIFT_TOKEN) return <p key={c}>{t("shiftIntroText")}</p>;
              const stroke = findStroke(controller.layout, c);
              return stroke ? (
                <p key={c}>
                  <strong>{keyLabel(c, t)}</strong>: {t("newKeyText", { finger: t(`finger_${stroke.key.finger}` as never) })}
                </p>
              ) : null;
            })}
            {introAltGr && <p className="kl-altgr-note" data-testid="altgr-note">{t("altGrIntroText")}</p>}
            <VirtualKeyboard
              layout={controller.layout}
              targetCode={view.newKeys[0] === SHIFT_TOKEN ? "ShiftLeft" : (findStroke(controller.layout, view.newKeys[0] ?? "")?.key.code ?? null)}
              modifierCodes={[
                ...(view.newKeys[0] === SHIFT_TOKEN ? ["ShiftRight"] : view.newKeys.slice(1).map((c) => findStroke(controller.layout, c)?.key.code ?? "")),
                ...(introAltGr ? ["AltRight"] : []),
              ]}
              unlocked={view.unlockedSet}
            />
            <div className="kl-card-actions">
              <button className="kl-btn kl-btn-primary" data-primary onClick={() => controller.begin()}>
                {t("startSegment")}
              </button>
            </div>
          </>
        </Modal>
      )}

      {view.phase === "interlude" && view.segment && (
        <Modal labelledBy="seg-title" light>
          <>
            <h2 id="seg-title">{t(content === "sentences" ? "sentencesOf" : "segmentOf", { n: view.segment.number })}</h2>
            {view.segment.caught && <p className="kl-caught" data-testid="challenge-caught">{t(`challengeCaught${lookSuffix}`)}</p>}
            {s.showRewards && view.segment.earned.length > 0 && <EarnedList earned={view.segment.earned} t={t} />}
            <div className="kl-stats-row">
              <div>
                <strong>{formatPercent(view.segment.accuracy, s.uiLanguage)}</strong>
                <span>{t("accuracy")}</span>
              </div>
              <div>
                <strong>{view.segment.cpm === null ? "–" : Math.round(view.segment.cpm)}</strong>
                <span>{t("cpmUnit")}</span>
              </div>
            </div>
            {view.segment.unlockedNow.length > 0 ? (
              <p className="kl-unlock">{t("unlocked", { keys: view.segment.unlockedNow.map((c) => keyLabel(c, t)).join(" ") })}</p>
            ) : view.segment.blocking.length > 0 && view.segment.next ? (
              <div className="kl-unlock-list">
                <p className="kl-muted">{t("unlockTitle", { keys: view.segment.next.map((c) => keyLabel(c, t)).join(" ") })}</p>
                <ul>
                  {view.segment.blocking.map((k) => (
                    <li key={k.char}>{unlockLine(k, t, s.uiLanguage)}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <div className="kl-card-actions">
              <button className="kl-btn kl-btn-primary" data-primary onClick={() => controller.next()}>
                {t("continue")}
              </button>
              <button className="kl-btn" onClick={() => controller.endSession()}>
                {t("endSession")}
              </button>
            </div>
          </>
        </Modal>
      )}

      <p className="kl-touch-note">{t("noKeyboard")}</p>
      <button className="kl-visually-hidden" onClick={() => onExit(false)}>
        {t("backHome")}
      </button>
    </div>
  );
}
