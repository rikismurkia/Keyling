import { LEARNING_CONFIG as C } from "../core/learning/config";
import type { KeyUnlockStatus } from "../core/learning/unlockProgress";
import { formatPercent, keyLabel, type Translator } from "../i18n/strings";

/** One short line saying what a key still needs before the next unlock. */
export function unlockLine(k: KeyUnlockStatus, t: Translator, lang: string): string {
  const key = keyLabel(k.char, t);
  switch (k.missing) {
    case "attempts":
      return t("missing_attempts", { key, n: C.unlock.minAttempts - k.attempts });
    case "accuracy":
      return t("missing_accuracy", { key, acc: formatPercent(k.accuracy, lang), need: formatPercent(C.unlock.minRecentAccuracy, lang) });
    case "speed":
      return t("missing_speed", { key, pct: formatPercent(k.speed === null ? 0 : Math.min(0.99, k.speed), lang) });
    case "stability":
      return t("missing_stability", { key, n: C.unlock.stableSegments - k.stableSegments });
    default:
      return key;
  }
}
