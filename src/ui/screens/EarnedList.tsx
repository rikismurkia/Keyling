import { itemOf } from "../../core/rewards/rewards";
import type { Translator } from "../../i18n/strings";

/** "New achievement" notes, shown between segments and on the results screen. */
export function EarnedList({ earned, t }: { earned: string[]; t: Translator }) {
  return (
    <ul className="kl-earned" data-testid="earned">
      {earned.map((id) => {
        const item = itemOf(id);
        return (
          <li key={id}>
            <span className="kl-ach-mark" aria-hidden="true">★</span>
            <span>
              <strong>{t("newAchievement", { name: t(`ach_${id}` as never) })}</strong>
              {item && <small>{t("newItem", { item: t(`item_${item.id}` as never) })}</small>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
