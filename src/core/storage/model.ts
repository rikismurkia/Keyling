import type { SessionSummary } from "../game/session";
import type { GameMode } from "../game/monster";
import type { Pace } from "../learning/config";
import type { LayoutProgress } from "../learning/progress";
import type { RewardState } from "../rewards/rewards";
import type { SpeedTestRecord } from "../speedtest/speedTest";

export type UiLanguage = "lt" | "en";
export type ExerciseLanguageId = "lt" | "en";

export interface Settings {
  uiLanguage: UiLanguage;
  exerciseLanguage: ExerciseLanguageId;
  layoutId: string;
  pace: Pace;
  mode: GameMode;
  showKeyboard: boolean;
  showHands: boolean;
  sound: boolean;
  /** "system" follows prefers-reduced-motion. */
  reducedMotion: "system" | "on" | "off";
  /** Achievements and cosmetic items; can be turned off entirely. */
  showRewards: boolean;
  /** Length of one session in minutes of active typing. */
  sessionMinutes: SessionMinutes;
  /** Bigger interface text (young readers, low vision). */
  largeText: boolean;
  /** Visual style: theme, how the characters are drawn and how loud threat and defeat look. */
  look: Look;
}

/**
 * playful: bright and round, cute characters, a friendly monster, nothing startling.
 * bold: the standard diorama with the most dramatic chase (pulse when close, shake when caught).
 * minimal: quiet neutral theme, plain characters, threat and defeat shown only as information.
 * paper: warm off-white with ink-dark type, an editorial take on the paper diorama; quiet like minimal.
 * night: a dark, low-glare theme for evenings; quiet like minimal.
 */
export const LOOKS = ["playful", "bold", "minimal", "paper", "night"] as const;
export type Look = (typeof LOOKS)[number];

/** Looks that keep the chase informational: muted characters, no claws, no shaking. */
export function quietLook(look: Look): boolean {
  return look === "minimal" || look === "paper" || look === "night";
}

export const SESSION_MINUTES = [3, 5, 10] as const;
export type SessionMinutes = (typeof SESSION_MINUTES)[number];

/** Who is learning: only a shortcut for sensible starting settings. */
export type Audience = "child" | "teen" | "adult";

export function audienceDefaults(a: Audience): Pick<Settings, "pace" | "sessionMinutes" | "largeText" | "look"> {
  if (a === "child") return { pace: "gentle", sessionMinutes: 3, largeText: true, look: "playful" };
  if (a === "teen") return { pace: "calm", sessionMinutes: 5, largeText: false, look: "bold" };
  return { pace: "steady", sessionMinutes: 5, largeText: false, look: "minimal" };
}

/** Origami animals: friendly characters, the default for children. */
export const ANIMAL_AVATARS = ["fox", "owl", "frog", "cat", "bear", "bunny"] as const;
/** Paper figures and folded objects: neutral avatars that suit any age. */
export const FIGURE_AVATARS = ["figure", "robot", "crane", "plane", "boat", "star"] as const;
export const AVATARS = [...ANIMAL_AVATARS, ...FIGURE_AVATARS] as const;
export type Avatar = (typeof AVATARS)[number];

/** The avatar picked first for a new profile of this audience. */
export function audienceAvatar(a: Audience): Avatar {
  return a === "adult" ? "figure" : "fox";
}

export interface Profile {
  id: string;
  name: string;
  avatar: Avatar;
  createdAt: number;
  /** Finished the finger introduction. */
  introDone: boolean;
  /** Chose the skill check at onboarding and has not taken it yet. */
  placementPending: boolean;
  settings: Settings;
  /** Learning progress per keyboard layout. Never shared between layouts. */
  progress: Record<string, LayoutProgress>;
  sessions: SessionSummary[];
  /** Achievements earned and cosmetics worn. */
  rewards: RewardState;
  /** One-minute speed tests, oldest first. */
  speedTests: SpeedTestRecord[];
}

export interface SaveData {
  version: typeof SAVE_VERSION;
  /** UI language before any profile exists. */
  deviceUiLanguage: UiLanguage;
  activeProfileId: string | null;
  profiles: Profile[];
}

export const SAVE_VERSION = 1;

export function defaultSettings(ui: UiLanguage): Settings {
  return {
    uiLanguage: ui,
    exerciseLanguage: ui,
    layoutId: ui === "lt" ? "lt-numeric" : "us-qwerty",
    pace: "calm",
    mode: "learning",
    showKeyboard: true,
    showHands: true,
    sound: true,
    reducedMotion: "system",
    showRewards: true,
    sessionMinutes: 5,
    largeText: false,
    look: "bold",
  };
}

export function emptySave(ui: UiLanguage = "lt"): SaveData {
  return { version: SAVE_VERSION, deviceUiLanguage: ui, activeProfileId: null, profiles: [] };
}
