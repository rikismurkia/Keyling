import { useEffect, useRef, type ReactNode } from "react";

/**
 * Dialog over the game. Focus first lands on the card itself and only moves to
 * the primary button after a short moment, so keys still being typed when the
 * dialog appears (a space, Enter) cannot press a button by accident. The page
 * behind is made inert by the caller, which keeps Tab inside the dialog.
 */
export const MODAL_GUARD_MS = 500;

export function Modal({ labelledBy, light, cardClass = "", onEscape, children }: {
  labelledBy: string;
  light?: boolean;
  cardClass?: string;
  onEscape?: () => void;
  children: ReactNode;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const before = document.activeElement as HTMLElement | null;
    card.focus({ preventScroll: true });
    const id = window.setTimeout(() => {
      if (document.activeElement === card) card.querySelector<HTMLElement>("[data-primary]")?.focus({ preventScroll: true });
    }, MODAL_GUARD_MS);
    return () => {
      window.clearTimeout(id);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  return (
    <div
      className={`kl-overlay ${light ? "kl-overlay-light" : ""}`}
      onKeyDown={(e) => {
        if (e.key === "Escape" && onEscape) {
          e.preventDefault();
          onEscape();
        }
      }}
    >
      <div ref={cardRef} className={`kl-card ${cardClass}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}
