import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Profile } from "../core/storage/model";
import { getLayout } from "../core/layouts/layouts";
import type { Translator } from "../i18n/strings";
import { PlayerCharacter } from "../scene/Characters";
import { selectProfile } from "./store";
import { ChartIcon, CheckIcon, ChevronIcon, GearIcon, HangerIcon, PathIcon, PlusIcon, TrophyIcon } from "./icons";

export type NavTarget = "home" | "stats" | "leaderboard" | "wardrobe" | "settings";

/**
 * The bar on top of every menu screen: one click to any part of the app and to
 * another player, so nothing has to be reached by scrolling down to a button.
 */
export function AppBar({ profile, profiles, current, t, onNavigate, onNewProfile }: {
  profile: Profile;
  profiles: Profile[];
  current: NavTarget | null;
  t: Translator;
  onNavigate: (to: NavTarget) => void;
  onNewProfile: () => void;
}) {
  const items: { id: NavTarget; label: string; icon: ReactNode; badge?: number; testId: string }[] = [
    { id: "home", label: t("navLearn"), icon: <PathIcon />, testId: "nav-home" },
    { id: "stats", label: t("stats"), icon: <ChartIcon />, testId: "stats" },
    { id: "leaderboard", label: t("leaderboard"), icon: <TrophyIcon />, testId: "leaderboard-btn" },
    ...(profile.settings.showRewards
      ? [{ id: "wardrobe" as const, label: t("wardrobe"), icon: <HangerIcon />, badge: profile.rewards.earned.length, testId: "wardrobe" }]
      : []),
    { id: "settings", label: t("settings"), icon: <GearIcon />, testId: "settings" },
  ];
  return (
    <header className="kl-appbar">
      <div className="kl-appbar-inner">
        <button type="button" className="kl-brand-small" onClick={() => onNavigate("home")} aria-label={`Keyling: ${t("navLearn")}`}>
          <span className="kl-logo" aria-hidden="true">K</span>
          <span className="kl-brand-name">Keyling</span>
        </button>
        <nav className="kl-nav" aria-label={t("menu")}>
          {items.map((it) => (
            <button
              key={it.id}
              type="button"
              className="kl-nav-item"
              aria-current={current === it.id ? "page" : undefined}
              onClick={() => onNavigate(it.id)}
              data-testid={it.testId}
            >
              {it.icon}
              <span className="kl-nav-label">{it.label}</span>
              {it.badge !== undefined && <span className="kl-badge">{it.badge}</span>}
            </button>
          ))}
        </nav>
        <ProfileMenu profile={profile} profiles={profiles} t={t} onNewProfile={onNewProfile} />
      </div>
    </header>
  );
}

/** Who is playing: the current player, and every other player on this device one click away. */
function ProfileMenu({ profile, profiles, t, onNewProfile }: { profile: Profile; profiles: Profile[]; t: Translator; onNewProfile: () => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    rootRef.current?.querySelector<HTMLElement>("[role=menuitemradio][aria-checked=true]")?.focus();
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  const onMenuKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(rootRef.current?.querySelectorAll<HTMLElement>("[role^=menuitem]") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLElement);
    items[(i + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };
  return (
    <div className="kl-profile-menu" ref={rootRef}>
      <button
        ref={buttonRef}
        type="button"
        className="kl-profile-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`${t("switchProfile")}: ${profile.name}`}
        onClick={() => setOpen((o) => !o)}
        data-testid="profile-menu"
      >
        <span className="kl-profile-face" aria-hidden="true">
          <PlayerCharacter avatar={profile.avatar} mood="idle" size={26} />
        </span>
        <span className="kl-profile-name">{profile.name}</span>
        <ChevronIcon />
      </button>
      {open && (
        <div className="kl-menu" role="menu" aria-label={t("switchProfile")} onKeyDown={onMenuKey}>
          <p className="kl-menu-title">{t("players")}</p>
          {profiles.map((p) => (
            <button
              key={p.id}
              type="button"
              role="menuitemradio"
              aria-checked={p.id === profile.id}
              className="kl-menu-item"
              onClick={() => {
                selectProfile(p.id);
                setOpen(false);
              }}
            >
              <span className="kl-profile-face" aria-hidden="true">
                <PlayerCharacter avatar={p.avatar} mood="idle" size={30} />
              </span>
              <span className="kl-menu-text">
                <strong>{p.name}</strong>
                <small>{getLayout(p.settings.layoutId).name}</small>
              </span>
              {p.id === profile.id && <CheckIcon />}
            </button>
          ))}
          <div className="kl-menu-sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="kl-menu-item"
            onClick={() => {
              setOpen(false);
              onNewProfile();
            }}
            data-testid="new-profile"
          >
            <span className="kl-menu-plus" aria-hidden="true"><PlusIcon /></span>
            <span className="kl-menu-text"><strong>{t("newProfile")}</strong></span>
          </button>
        </div>
      )}
    </div>
  );
}
