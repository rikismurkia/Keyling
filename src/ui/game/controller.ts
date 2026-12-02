import { KeyInputNormalizer, compositionChars, type RawKeyEvent } from "../../core/input/normalize";
import { LayoutMismatchDetector } from "../../core/input/layoutMismatch";
import { getLanguage } from "../../core/languages/languages";
import { findStroke, getLayout, modifierCodes } from "../../core/layouts/layouts";
import type { Finger, Layout } from "../../core/layouts/types";
import { targetMsPerChar } from "../../core/learning/config";
import { assistFor, type Assist } from "../../core/learning/assist";
import { unlockProgress, type KeyUnlockStatus } from "../../core/learning/unlockProgress";
import { activeKeys, typicalCpm, type LayoutProgress } from "../../core/learning/progress";
import { ActiveClock } from "../../core/game/clock";
import { baseRateFor, MonsterPacer } from "../../core/game/monster";
import { MistakeMeter } from "../../core/game/mistakeMeter";
import { statKey } from "../../core/exercise/generator";
import { applyRewardEvent } from "../../core/rewards/rewards";
import {
  applyRun,
  buildReport,
  completePracticeSegment,
  completeSegment,
  planSegment,
  planSentenceSegment,
  type SessionContent,
  SESSION_SECONDS,
  type SegmentPlan,
  type SessionReport,
  type SessionSummary,
} from "../../core/game/session";
import { TypingRun } from "../../core/game/typingRun";
import type { Block } from "../../core/exercise/generator";
import { randomSeed } from "../../core/exercise/rng";
import type { Profile } from "../../core/storage/model";
import { activeProfile, orderFor, progressFor, updateProfile } from "../store";
import { sounds } from "../sound";

export type Phase = "intro" | "playing" | "paused" | "interlude" | "done";

export interface Feedback {
  kind: "correct" | "wrong";
  at: number;
  expected?: string;
  wrongCode?: string | null;
  capsLock?: boolean;
}

export interface SegmentInfo {
  number: number;
  accuracy: number | null;
  cpm: number | null;
  unlockedNow: string[];
  blockingKey: string | null;
  /** Keys still holding back the next unlock (most urgent first). */
  blocking: KeyUnlockStatus[];
  next: string[] | null;
  /** Challenge mode: the monster caught the player and ended this segment early. */
  caught: boolean;
  /** Achievements earned with this segment. */
  earned: string[];
}

export interface GameView {
  phase: Phase;
  pauseReason: "user" | "blur" | null;
  blocks: Block[];
  index: number;
  feedback: Feedback | null;
  wrongStreak: number;
  accuracy: number | null;
  segmentNo: number;
  segmentProgress: number;
  focus: string | null;
  newKeys: string[];
  caughtAt: number | null;
  /** Mistake bar fill, 0..1. */
  mistakes: number;
  /** performance.now() when the mistake bar last filled up. */
  meterFullAt: number | null;
  mismatch: boolean;
  segment: SegmentInfo | null;
  report: SessionReport | null;
  unlockedSet: Set<string>;
  target: { code: string | null; modifiers: string[]; fingers: Finger[] } | null;
  assist: Assist;
  /** performance.now() when the current block became current (or the last mistake). */
  blockSince: number;
}

export class GameController {
  readonly layout: Layout;
  readonly meter = new MistakeMeter();
  /** Everything earned during this session (shown on the results screen). */
  sessionEarned: string[] = [];
  private order: string[][];
  private progress: LayoutProgress;
  private readonly startProgress: LayoutProgress;
  private readonly targetMs: number;
  private readonly sessionMs: number;
  private readonly words: readonly string[];
  private readonly sentences: readonly string[];
  private usedSentences = new Set<string>();
  private clock = new ActiveClock();
  private normalizer = new KeyInputNormalizer();
  private mismatch: LayoutMismatchDetector;
  private run!: TypingRun;
  monster!: MonsterPacer;
  private plan!: SegmentPlan;
  private lastTick: number | null = null;
  private sessionCorrect = 0;
  private sessionWrong = 0;
  private sessionCpms: number[] = [];
  private listeners = new Set<() => void>();
  view: GameView;

  constructor(private profile: Profile, readonly content: SessionContent = "keys") {
    const s = profile.settings;
    this.layout = getLayout(s.layoutId);
    this.order = orderFor(s);
    this.progress = progressFor(profile);
    this.startProgress = this.progress;
    this.targetMs = targetMsPerChar(s.pace);
    this.sessionMs = (s.sessionMinutes ? s.sessionMinutes * 60 : SESSION_SECONDS) * 1000;
    this.words = getLanguage(s.exerciseLanguage).words;
    this.sentences = getLanguage(s.exerciseLanguage).sentences;
    this.mismatch = new LayoutMismatchDetector(this.layout);
    this.view = this.emptyView();
    this.startSegment([]);
  }

  private emptyView(): GameView {
    return {
      phase: "playing", pauseReason: null, blocks: [], index: 0, feedback: null, wrongStreak: 0, accuracy: null,
      segmentNo: 0, segmentProgress: 0, focus: null, newKeys: [], caughtAt: null, mistakes: 0, meterFullAt: null, mismatch: false, segment: null,
      report: null, unlockedSet: new Set(), target: null,
      assist: assistFor(undefined, this.targetMs, 0), blockSince: 0,
    };
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(patch: Partial<GameView>) {
    this.view = { ...this.view, ...patch };
    for (const l of this.listeners) l();
  }

  private targetInfo(): GameView["target"] {
    const block = this.run.current;
    if (!block) return null;
    const stroke = findStroke(this.layout, block.char);
    if (!stroke) return { code: null, modifiers: [], fingers: [] };
    const mods = modifierCodes(stroke);
    const fingers: Finger[] = [stroke.key.finger];
    for (const m of mods) {
      if (m === "ShiftLeft") fingers.push("L5");
      if (m === "ShiftRight") fingers.push("R5");
      if (m === "AltRight") fingers.push("RT");
    }
    return { code: stroke.key.code, modifiers: mods, fingers };
  }

  private assistNow(wrongStreak: number): Assist {
    const c = this.run.current?.char;
    return assistFor(c ? this.progress.keys[statKey(c)] : undefined, this.targetMs, wrongStreak);
  }

  private startSegment(newKeys: string[]) {
    if (this.content === "sentences") {
      this.plan = planSentenceSegment(this.progress, this.order, this.sentences, this.targetMs, randomSeed(), this.usedSentences);
      for (const s of this.plan.sentences ?? []) this.usedSentences.add(s);
    } else {
      this.plan = planSegment(this.progress, this.order, this.layout, this.words, this.targetMs, randomSeed(), newKeys);
    }
    this.run = new TypingRun(this.plan.blocks, this.clock.now());
    // The last key of the previous segment was released while a dialog had focus:
    // forget it, or the first press of that key here would count as "still held".
    this.normalizer.reset();
    const mode = this.profile.settings.mode;
    this.monster = new MonsterPacer({ mode, baseRate: baseRateFor(mode, typicalCpm(this.progress)), newKeys: newKeys.length > 0 });
    this.meter.reset();
    const intro = newKeys.length > 0;
    if (!intro) this.clock.start();
    this.lastTick = null;
    this.emit({
      phase: intro ? "intro" : "playing",
      pauseReason: null,
      blocks: this.plan.blocks,
      index: 0,
      feedback: null,
      wrongStreak: 0,
      segmentNo: this.view.segmentNo + 1,
      segmentProgress: 0,
      mistakes: 0,
      focus: this.plan.focus,
      newKeys,
      segment: null,
      unlockedSet: new Set(activeKeys(this.progress, this.order)),
      target: this.targetInfo(),
      assist: this.assistNow(0),
      blockSince: performance.now(),
    });
  }

  /** Start typing after the new-key introduction. */
  begin() {
    if (this.view.phase !== "intro") return;
    this.normalizer.reset();
    this.clock.start();
    this.run.markBreak(this.clock.now());
    this.lastTick = null;
    this.emit({ phase: "playing", blockSince: performance.now() });
  }

  private soundOn(): boolean {
    return (activeProfile()?.settings ?? this.profile.settings).sound;
  }

  /* ---------------- input ---------------- */

  keydown(e: RawKeyEvent): "handled" | "pass" {
    const action = this.normalizer.keydown(e);
    if (this.view.phase === "paused" || this.view.phase === "interlude") {
      if (action.type === "ignore" && e.key === "Enter") return "pass"; // buttons handle Enter
      return "pass";
    }
    if (this.view.phase !== "playing") return "pass";
    switch (action.type) {
      case "pause":
        this.pause("user");
        return "handled";
      case "compose":
        return "handled";
      case "ignore":
        return action.reason === "shortcut" || action.reason === "control" ? "pass" : "handled";
      case "char":
        if (this.mismatch.observe(action.code, action.char, action.shift, action.altgr, action.capsLock)) {
          this.emit({ mismatch: true });
        }
        this.typeChar(action.char, action.capsLock, action.code);
        return "handled";
    }
  }

  keyup(e: { code: string; key: string }) {
    this.normalizer.keyup(e);
  }

  /** Focus left the play area: key releases can no longer be seen, so forget held keys. */
  blur() {
    this.normalizer.reset();
    this.pause("blur");
  }

  /** Text from a finished dead-key / IME composition. */
  composition(data: string) {
    if (this.view.phase !== "playing") return;
    for (const c of compositionChars(data)) this.typeChar(c, false, null);
  }

  private typeChar(char: string, capsLock: boolean, code: string | null) {
    const res = this.run.press(char, this.clock.now(), capsLock);
    const now = performance.now();
    if (res.kind === "correct") {
      this.sessionCorrect++;
      this.monster.onCorrect(this.run.recentRate());
      this.meter.onCorrect();
      if (this.soundOn()) sounds.correct(res.index % 4);
      if (res.done) {
        this.finishSegment();
        return;
      }
      this.emit({
        index: this.run.index,
        feedback: { kind: "correct", at: now },
        wrongStreak: 0,
        accuracy: this.run.accuracy(),
        segmentProgress: this.run.index / this.plan.blocks.length,
        mistakes: this.meter.fraction,
        target: this.targetInfo(),
        assist: this.assistNow(0),
        blockSince: now,
      });
    } else if (res.kind === "wrong") {
      this.sessionWrong++;
      this.monster.onWrong(res.streak);
      if (this.soundOn()) sounds.wrong();
      const full = this.meter.onWrong();
      if (full) this.monster.forceCatch();
      this.emit({
        mistakes: full ? 1 : this.meter.fraction,
        ...(full ? { meterFullAt: now, caughtAt: now } : {}),
        feedback: { kind: "wrong", at: now, expected: res.expected, wrongCode: code, capsLock: res.capsLockHint },
        wrongStreak: res.streak,
        accuracy: this.run.accuracy(),
        assist: this.assistNow(res.streak),
        blockSince: now,
      });
    }
  }

  /* ---------------- time ---------------- */

  tick(perfNow: number) {
    if (this.view.phase !== "playing") {
      this.lastTick = null;
      return;
    }
    const dt = this.lastTick === null ? 0 : perfNow - this.lastTick;
    this.lastTick = perfNow;
    const ev = this.monster.update(dt);
    if (ev === "catch") {
      if (this.monster.opts.mode === "challenge") this.finishSegment(true);
      else if (this.monster.opts.mode === "learning") this.emit({ caughtAt: perfNow });
    }
  }

  pause(reason: "user" | "blur") {
    if (this.view.phase !== "playing") return;
    this.clock.stop();
    this.normalizer.reset();
    this.emit({ phase: "paused", pauseReason: reason });
  }

  resume() {
    if (this.view.phase !== "paused") return;
    this.normalizer.reset();
    this.clock.start();
    this.run.markBreak(this.clock.now());
    this.lastTick = null;
    this.emit({ phase: "playing", pauseReason: null, blockSince: performance.now() });
  }

  dismissMismatch() {
    this.emit({ mismatch: false });
  }

  /* ---------------- segments & session ---------------- */

  private finishSegment(caught = false) {
    this.clock.stop();
    this.normalizer.reset();
    const out =
      this.content === "sentences"
        ? completePracticeSegment(this.progress, this.run, Date.now())
        : completeSegment(this.progress, this.run, this.order, this.targetMs, Date.now());
    this.progress = out.progress;
    if (out.cpm !== null) this.sessionCpms.push(out.cpm);
    const reward = applyRewardEvent(this.profile.rewards, {
      kind: "segment",
      correct: this.run.resolutions.length,
      wrong: this.run.resolutions.reduce((a, r) => a + r.misses, 0),
      accuracy: out.accuracy,
      unlockedNow: out.unlockedNow,
      unlocked: this.progress.unlocked,
      mode: this.profile.settings.mode,
      caught,
    });
    this.profile = { ...this.profile, rewards: reward.state };
    this.sessionEarned = [...this.sessionEarned, ...reward.earned];
    this.save();
    if (out.unlockedNow.length && this.soundOn()) sounds.unlock();
    this.emit({
      phase: "interlude",
      index: this.run.index,
      segmentProgress: 1,
      accuracy: this.run.accuracy(),
      target: null,
      segment: {
        number: this.view.segmentNo,
        accuracy: out.accuracy,
        cpm: out.cpm,
        unlockedNow: out.unlockedNow,
        blockingKey: out.blockingKey,
        caught,
        earned: reward.earned,
        ...(() => {
          if (this.content === "sentences") return { blocking: [], next: null };
          const u = unlockProgress(this.progress, this.order, this.targetMs);
          return { blocking: u.blocking.slice(0, 2), next: u.next };
        })(),
      },
    });
  }

  /** After the interlude: next segment, or results when the session time is used. */
  next() {
    if (this.view.phase !== "interlude") return;
    if (this.clock.now() >= this.sessionMs) {
      this.endSession();
      return;
    }
    this.startSegment(this.view.segment?.unlockedNow ?? []);
  }

  endSession() {
    this.clock.stop();
    if (this.view.phase === "playing" || this.view.phase === "paused") {
      // Keep what was typed in the unfinished segment (stats only, no stability credit).
      this.progress = applyRun(this.progress, this.run, Date.now());
    }
    const accuracy = this.sessionCorrect + this.sessionWrong ? this.sessionCorrect / (this.sessionCorrect + this.sessionWrong) : null;
    const cpm = this.sessionCpms.length ? this.sessionCpms.reduce((a, b) => a + b, 0) / this.sessionCpms.length : this.run.cpm();
    const summary: SessionSummary = {
      at: Date.now(),
      layoutId: this.layout.id,
      exerciseLanguage: this.profile.settings.exerciseLanguage,
      mode: this.profile.settings.mode,
      activeMs: Math.round(this.clock.now()),
      correct: this.sessionCorrect,
      wrong: this.sessionWrong,
      accuracy,
      cpm: cpm === null ? null : Math.round(cpm),
      activeKeyCount: activeKeys(this.progress, this.order).length,
      unlocked: this.progress.unlocked.filter((c) => !this.startProgress.unlocked.includes(c)),
      ...(this.content === "sentences" ? { content: "sentences" as const } : {}),
    };
    const report = buildReport(summary, this.profile.sessions, this.startProgress, this.progress, this.order, this.targetMs);
    if (summary.correct > 0) {
      const reward = applyRewardEvent(this.profile.rewards, { kind: "session" });
      this.sessionEarned = [...this.sessionEarned, ...reward.earned];
      this.profile = { ...this.profile, sessions: [...this.profile.sessions, summary].slice(-200), rewards: reward.state };
      this.save();
    }
    this.emit({ phase: "done", report });
  }

  private save() {
    const progress = this.progress;
    const layoutId = this.layout.id;
    const sessions = this.profile.sessions;
    // Keep cosmetics chosen elsewhere (equipped), take counters and achievements from the game.
    const { earned, stats } = this.profile.rewards;
    updateProfile(this.profile.id, (p) => ({
      ...p,
      progress: { ...p.progress, [layoutId]: progress },
      sessions,
      rewards: { ...p.rewards, earned: [...new Set([...p.rewards.earned, ...earned])], stats },
    }));
  }
}
