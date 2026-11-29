import { emptyRewards } from "../core/rewards/rewards";
import { useSyncExternalStore } from "react";
import { teachingOrder } from "../core/languages/compat";
import { getLanguage } from "../core/languages/languages";
import { getLayout } from "../core/layouts/layouts";
import { newLayoutProgress, type LayoutProgress } from "../core/learning/progress";
import { defaultSettings, type Avatar, type Profile, type SaveData, type Settings, type UiLanguage } from "../core/storage/model";
import { loadSave, writeSave, type KeyValueStore } from "../core/storage/storage";

function browserStore(): KeyValueStore {
  try {
    return window.localStorage;
  } catch {
    const mem = new Map<string, string>();
    return { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => void mem.set(k, v) };
  }
}

const storage = browserStore();
let state: SaveData = loadSave(storage);
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getState(): SaveData {
  return state;
}

/** False after a write to the browser storage failed (full or blocked): progress then lives only in this tab. */
let saveOk = true;

export function setState(next: SaveData): void {
  state = next;
  saveOk = writeSave(storage, state);
  emit();
}

export function useSaveOk(): boolean {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => saveOk,
  );
}

export function useSave(): SaveData {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}

export function activeProfile(s: SaveData = state): Profile | null {
  return s.profiles.find((p) => p.id === s.activeProfileId) ?? null;
}

export function updateProfile(id: string, fn: (p: Profile) => Profile): void {
  setState({ ...state, profiles: state.profiles.map((p) => (p.id === id ? fn(p) : p)) });
}

export function createProfile(name: string, avatar: Avatar, settings: Settings, placementPending = false): Profile {
  const id = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const profile: Profile = { id, name, avatar, createdAt: Date.now(), introDone: false, placementPending, settings, progress: {}, sessions: [], rewards: emptyRewards(), speedTests: [] };
  setState({ ...state, activeProfileId: id, profiles: [...state.profiles, profile] });
  return profile;
}

/** Removes a profile and all its progress; another profile becomes active (or none, which opens onboarding). */
export function deleteProfile(id: string): void {
  const profiles = state.profiles.filter((p) => p.id !== id);
  const activeProfileId = state.activeProfileId === id ? (profiles[0]?.id ?? null) : state.activeProfileId;
  setState({ ...state, profiles, activeProfileId });
}

export function setDeviceLanguage(ui: UiLanguage): void {
  setState({ ...state, deviceUiLanguage: ui });
}

export function selectProfile(id: string | null): void {
  setState({ ...state, activeProfileId: id });
}

export function replaceAll(data: SaveData): void {
  setState(data);
}

export function newProfileSettings(ui: UiLanguage): Settings {
  return defaultSettings(ui);
}

/** Teaching order for the profile's current layout × exercise language. */
export function orderFor(settings: Settings): string[][] {
  return teachingOrder(getLayout(settings.layoutId), getLanguage(settings.exerciseLanguage));
}

/** Progress for the profile's current layout, created on first use. */
export function progressFor(profile: Profile): LayoutProgress {
  const { layoutId } = profile.settings;
  return profile.progress[layoutId] ?? newLayoutProgress(layoutId, orderFor(profile.settings));
}
