import { getLayout } from "../../core/layouts/layouts";
import type { Finger } from "../../core/layouts/types";
import type { Profile } from "../../core/storage/model";
import { Hands } from "../../scene/Hands";
import { VirtualKeyboard } from "../../scene/VirtualKeyboard";
import type { Translator } from "../../i18n/strings";

const HOME: Finger[] = ["L5", "L4", "L3", "L2", "R2", "R3", "R4", "R5", "RT"];

export function Intro({ profile, t, onStart }: { profile: Profile; t: Translator; onStart: () => void }) {
  const layout = getLayout(profile.settings.layoutId);
  return (
    <main className="kl-page">
      <div className="kl-card kl-card-wide kl-intro">
        <h1>{t("introTitle")}</h1>
        <div className="kl-intro-visual">
          <VirtualKeyboard layout={layout} targetCode="KeyF" modifierCodes={["KeyJ"]} />
          <Hands fingers={HOME} />
        </div>
        <ol className="kl-steps">
          <li>{t("introText1")}</li>
          <li>{t("introText2")}</li>
          <li>{t("introText3")}</li>
        </ol>
        <p className="kl-muted kl-small">{t("introHonest")}</p>
        <div className="kl-card-actions">
          <button className="kl-btn kl-btn-primary kl-btn-big" autoFocus onClick={onStart}>
            {t("introGo")}
          </button>
        </div>
      </div>
    </main>
  );
}
