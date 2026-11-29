/** Small line icons drawn as SVG so they look the same on every system (no emoji fonts). */
const base = { width: 20, height: 20, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true } as const;

export function SoundIcon({ on }: { on: boolean }) {
  return (
    <svg {...base}>
      <path d="M4 9.5h3l5-4v13l-5-4H4z" fill="currentColor" stroke="none" />
      {on ? <path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" /> : <path d="M16 9l5 6M21 9l-5 6" />}
    </svg>
  );
}

export function KeyboardIcon() {
  return (
    <svg {...base}>
      <rect x="2.5" y="6" width="19" height="12" rx="2.5" />
      <path d="M6.5 10h.01M10 10h.01M13.5 10h.01M17 10h.01M6.5 13.5h.01M17 13.5h.01M9.5 14h5" />
    </svg>
  );
}

export function PauseIcon() {
  return (
    <svg {...base} strokeWidth={3}>
      <path d="M8.5 6v12M15.5 6v12" />
    </svg>
  );
}

export function HomeIcon() {
  return (
    <svg {...base}>
      <path d="M4 11l8-7 8 7M6.5 9.5V19h11V9.5" />
    </svg>
  );
}
