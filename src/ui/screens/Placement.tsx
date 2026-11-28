import { useEffect, useMemo, useRef, useState } from "react";
import { ActiveClock } from "../../core/game/clock";
import { TypingRun, type CharResolution } from "../../core/game/typingRun";
import { KeyInputNormalizer } from "../../core/input/normalize";
import { createRng, randomSeed } from "../../core/exercise/rng";
import { getLayout } from "../../core/layouts/layouts";
import { targetMsPerChar } from "../../core/learning/config";
import { applyPlacement, buildPlacementSteps, judgeStep } from "../../core/learning/placement";
import type { Profile } from "../../core/storage/model";
import { VirtualKeyboard } from "../../scene/VirtualKeyboard";
import { keyLabel, type Translator } from "../../i18n/strings";
import { orderFor, progressFor, updateProfile } from "../store";

/**
 * Skill check: a calm run without the monster. Each step tests one more group
 * of keys; the first step that is not comfortable ends the check.
 */
export function Placement({ profile, t, onDone }: { profile: Profile; t: Translator; onDone: () => void }) {
  const order = useMemo(() => orderFor(profile.settings), [profile.settings]);
  const steps = useMemo(() => buildPlacementSteps(order, createRng(randomSeed())), [order]);
  const layout = getLayout(profile.settings.layoutId);
  const targetMs = targetMsPerChar(profile.settings.pace);
  const clock = useRef(new ActiveClock());
  const normalizer = useRef(new KeyInputNormalizer());
  const all = useRef<CharResolution[]>([]);
  const [started, setStarted] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [run, setRun] = useState(() => new TypingRun(steps[0]!.blocks, 0));
  const [, setTick] = useState(0);
  const [wrongAt, setWrongAt] = useState(0);
  const [result, setResult] = useState<{ passed: number } | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const commit = useRef<() => void>(() => {});

  useEffect(() => {
    if (started && !result) rowRef.current?.focus();
  }, [started, result, stepIndex]);

  // Pause the clock whenever the window is not in use.
  useEffect(() => {
    const stop = () => clock.current.stop();
    window.addEventListener("blur", stop);
    document.addEventListener("visibilitychange", stop);
    return () => {
      window.removeEventListener("blur", stop);
      document.removeEventListener("visibilitychange", stop);
    };
  }, []);

  const finish = (passed: number) => {
    clock.current.stop();
    const base = progressFor(profile);
    const progress = applyPlacement(base, order, passed, all.current, Date.now());
    setResult({ passed });
    // Saved when the player continues, so this screen can show the result first.
    commit.current = () =>
      updateProfile(profile.id, (p) => ({
        ...p,
        placementPending: false,
        progress: { ...p.progress, [profile.settings.layoutId]: progress },
      }));
  };

  const onKey = (e: React.KeyboardEvent) => {
    const a = normalizer.current.keydown(e.nativeEvent);
    if (a.type === "pause") return;
    if (a.type !== "char") return;
    e.preventDefault();
    if (!clock.current.running) {
      clock.current.start();
      run.markBreak(clock.current.now());
    }
    const res = run.press(a.char, clock.current.now(), a.capsLock);
    if (res.kind === "wrong") setWrongAt(performance.now());
    if (res.kind === "correct" && res.done) {
      all.current.push(...run.resolutions);
      const verdict = judgeStep(steps[stepIndex]!.group, run.resolutions, targetMs);
      if (!verdict.passed) return finish(stepIndex);
      if (stepIndex + 1 >= steps.length) return finish(steps.length);
      const nextRun = new TypingRun(steps[stepIndex + 1]!.blocks, clock.current.now());
      setStepIndex(stepIndex + 1);
      setRun(nextRun);
      return;
    }
    setTick((n) => n + 1);
  };

  if (result) {
    const unlocked = order.slice(0, Math.max(1, result.passed)).flat();
    const next = order[Math.max(1, result.passed)];
    return (
      <main className="kl-page">
        <section className="kl-card kl-card-wide kl-placement" aria-labelledby="pl-title">
          <h1 id="pl-title">{t("placementTitle")}</h1>
          <div className="kl-keys-strip" style={{ justifyContent: "center" }}>
            {order.flat().map((c) => (
              <span key={c} className={unlocked.includes(c) ? "is-on" : next?.includes(c) ? "is-next" : ""}>
                {c === " " ? "␣" : keyLabel(c, t)}
              </span>
            ))}
          </div>
          <p data-testid="placement-result">
            {next
              ? t("placementResult", { n: unlocked.length, keys: next.map((c) => keyLabel(c, t)).join(" ") })
              : t("placementAll", { n: unlocked.length })}
          </p>
          <div className="kl-card-actions" style={{ justifyContent: "center" }}>
            <button className="kl-btn kl-btn-primary kl-btn-big" autoFocus onClick={() => { commit.current(); onDone(); }}>
              {t("continueLearning")}
            </button>
          </div>
        </section>
      </main>
    );
  }

  const step = steps[stepIndex]!;
  const current = run.current;
  return (
    <main className="kl-page">
      <section className="kl-card kl-card-wide kl-placement" aria-labelledby="pl-title">
        <h1 id="pl-title">{t("placementTitle")}</h1>
        {!started ? (
          <>
            <p>{t("placementText")}</p>
            <div className="kl-card-actions" style={{ justifyContent: "center" }}>
              <button className="kl-btn" onClick={() => finish(0)}>{t("placementSkip")}</button>
              <button className="kl-btn kl-btn-primary" autoFocus onClick={() => setStarted(true)}>{t("placementStart")}</button>
            </div>
          </>
        ) : (
          <>
            <p className="kl-muted">{t("placementStep", { n: stepIndex + 1, total: steps.length })}</p>
            <div className="kl-meter"><div style={{ width: `${(stepIndex / steps.length) * 100}%` }} /></div>
            <div
              ref={rowRef}
              className="kl-placement-row"
              tabIndex={0}
              data-testid="placement-area"
              aria-label={current ? t("pressKey", { key: keyLabel(current.char, t) }) : ""}
              onKeyDown={onKey}
              onKeyUp={(e) => normalizer.current.keyup(e.nativeEvent)}
              onBlur={() => { clock.current.stop(); normalizer.current.reset(); }}
              onPaste={(e) => e.preventDefault()}
            >
              {step.blocks.map((b, i) => (
                <span
                  key={`${stepIndex}-${i}`}
                  className={[
                    b.gapBefore ? "is-gap" : "",
                    i < run.index ? "is-done" : "",
                    i === run.index ? "is-current" : "",
                    i === run.index && performance.now() - wrongAt < 400 ? "is-wrong" : "",
                  ].join(" ")}
                >
                  {b.char === " " ? "␣" : b.char}
                </span>
              ))}
            </div>
            <VirtualKeyboard layout={layout} targetCode={null} modifierCodes={[]} />
          </>
        )}
      </section>
    </main>
  );
}
