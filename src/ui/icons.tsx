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

export function PathIcon() {
  return (
    <svg {...base}>
      <circle cx="6" cy="18" r="2" />
      <circle cx="18" cy="6" r="2" />
      <path d="M8 18h6a3 3 0 0 0 0-6h-4a3 3 0 0 1 0-6h6" />
    </svg>
  );
}

export function ChartIcon() {
  return (
    <svg {...base}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
    </svg>
  );
}

export function TrophyIcon() {
  return (
    <svg {...base}>
      <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8.5 20h7" />
    </svg>
  );
}

export function HangerIcon() {
  return (
    <svg {...base}>
      <path d="M12 7a2 2 0 1 1 2-2c0 1.2-2 1.6-2 3l9 7.5a1 1 0 0 1-.7 1.5H3.7a1 1 0 0 1-.7-1.5L12 8" />
    </svg>
  );
}

export function GearIcon() {
  return (
    <svg {...base}>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2.5v3M12 18.5v3M4.6 4.6l2.1 2.1M17.3 17.3l2.1 2.1M2.5 12h3M18.5 12h3M4.6 19.4l2.1-2.1M17.3 6.7l2.1-2.1" />
    </svg>
  );
}

export function ChevronIcon() {
  return (
    <svg {...base} width={16} height={16}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function PlusIcon() {
  return (
    <svg {...base} width={18} height={18}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  );
}

export function CheckIcon() {
  return (
    <svg {...base} width={18} height={18}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
