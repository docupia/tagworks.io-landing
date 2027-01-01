import type { Locale } from "@/lib/i18n";
import { text } from "@/lib/i18n";
import type { Webdesign } from "@/lib/webdesign";
import { BeachCanvas } from "./beach-canvas";
import { CollapsingPage } from "./fall/collapsing-page";
import { WalkGallery } from "./gallery3d/walk-gallery";
import { KineticShowcase } from "./kinetic/kinetic-showcase";
import { OfficeOverlay } from "./office-overlay";
import { TagworksDesktop } from "./os/desktop";
import { WebdesignStage } from "./stage";
import { Takoyaki } from "./takoyaki/takoyaki";
import { StackedToon } from "./toon-scroll/stacked-toon";
import { MatchaApp } from "@/components/matcha/matcha-app";
import { SurvivalKit } from "@/components/survival-kit/survival-kit";
import { AdTower } from "./tower/ad-tower";
import { TowerNav } from "./tower/tower-nav";

/** The app of a "desktop" experiment: what fills the window under the header. */
export function DesktopApp({ id, locale }: { id: string; locale: Locale }) {
  switch (id) {
    case "0009": return <CollapsingPage locale={locale} />;
    case "0010": return <AdTower locale={locale} />;
    case "0011": return <WalkGallery locale={locale} />;
    case "0012": return <KineticShowcase locale={locale} />;
    case "0013": return <TowerNav locale={locale} />;
    case "0014": return <StackedToon locale={locale} />;
    case "0015": return <MatchaApp locale={locale} framed />;
    case "0016": return <SurvivalKit locale={locale} />;
    case "0017": return <Takoyaki locale={locale} />;
    default: return <TagworksDesktop locale={locale} />;
  }
}

/**
 * Just the experiment, nothing around it: the stage, the overlay, the canvas or the
 * desktop app. Used by /webdesign/[id]/embed, which 0013 shows in its frame.
 */
export function WebdesignSample({ item, locale }: { item: Webdesign; locale: Locale }) {
  const tx = (english: string, korean: string) => text(locale, english, korean);
  if (item.layout === "desktop") return <DesktopApp id={item.id} locale={locale} />;
  if (item.layout === "overlay") return <OfficeOverlay locale={locale} />;
  if (item.layout === "canvas") return <BeachCanvas locale={locale} />;
  return (
    <WebdesignStage id={item.id} duration={item.duration} poster={item.poster} locale={locale} interactive={item.interactive}
      labels={{
        play: tx("Play", "재생"), pause: tx("Pause", "일시정지"), timeline: tx("Timeline", "타임라인"),
        live: tx("Playing live", "직접 조종 중"), replay: tx("Replay demo", "데모 다시 보기"),
        fullscreen: tx("Full screen", "전체화면"), exitFullscreen: tx("Exit full screen", "전체화면 끝내기"),
      }} />
  );
}
