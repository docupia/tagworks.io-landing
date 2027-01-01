// Well-known subscriptions: quick picks for the form, the page where each is managed
// or cancelled, and the names card statements show for them. No prices here: they
// differ by country and plan, and go out of date; the person types what they pay.

import type { Category } from "./subscriptions";

export interface Service {
  name: string;
  category: Category;
  url: string;
  /** Found in a statement line, ignoring case and spaces. More specific services come first. */
  aliases: string[];
}

export const SERVICES: Service[] = [
  { name: "YouTube Premium", category: "video", url: "https://www.youtube.com/paid_memberships", aliases: ["youtube", "유튜브"] },
  { name: "Netflix", category: "video", url: "https://www.netflix.com/account", aliases: ["netflix", "넷플릭스"] },
  { name: "Claude (Anthropic)", category: "ai", url: "https://claude.ai/settings/billing", aliases: ["anthropic", "claude.ai", "앤트로픽", "앤스로픽", "클로드"] },
  { name: "ChatGPT (OpenAI)", category: "ai", url: "https://chatgpt.com/", aliases: ["openai", "chatgpt", "챗지피티"] },
  { name: "Suno", category: "ai", url: "https://suno.com/account", aliases: ["suno"] },
  { name: "Vercel", category: "dev", url: "https://vercel.com/dashboard", aliases: ["vercel"] },
  { name: "Supabase", category: "dev", url: "https://supabase.com/dashboard/org/_/billing", aliases: ["supabase"] },
  { name: "Google AI / One", category: "storage", url: "https://one.google.com/settings", aliases: ["googleone", "google*one", "google*googleone", "구글원"] },
  { name: "Cursor", category: "dev", url: "https://cursor.com/dashboard", aliases: ["cursorai", "cursorusage", "anysphere"] },
  { name: "GitHub", category: "dev", url: "https://github.com/settings/billing", aliases: ["github"] },
  { name: "Midjourney", category: "ai", url: "https://www.midjourney.com/account", aliases: ["midjourney"] },
  { name: "Perplexity", category: "ai", url: "https://www.perplexity.ai/", aliases: ["perplexity"] },
  { name: "ElevenLabs", category: "ai", url: "https://elevenlabs.io/", aliases: ["elevenlabs"] },
  { name: "Cloudflare", category: "dev", url: "https://dash.cloudflare.com/", aliases: ["cloudflare"] },
  { name: "AWS", category: "dev", url: "https://console.aws.amazon.com/billing/", aliases: ["amazonwebservices", "awsemea", "aws.amazon"] },
  { name: "Disney+", category: "video", url: "https://www.disneyplus.com/account", aliases: ["disneyplus", "disney+", "디즈니플러스"] },
  { name: "TVING", category: "video", url: "https://www.tving.com/", aliases: ["tving", "티빙"] },
  { name: "Wavve", category: "video", url: "https://www.wavve.com/", aliases: ["wavve", "웨이브콘텐츠"] },
  { name: "Spotify", category: "music", url: "https://www.spotify.com/account/", aliases: ["spotify", "스포티파이"] },
  { name: "Melon", category: "music", url: "https://www.melon.com/", aliases: ["melon", "멜론"] },
  { name: "Coupang WOW", category: "shopping", url: "https://www.coupang.com/", aliases: ["쿠팡와우", "쿠팡(와우", "와우멤버십", "coupangwow"] },
  { name: "Naver Plus", category: "shopping", url: "https://nid.naver.com/membership/my", aliases: ["네이버플러스", "naverplus"] },
  { name: "Amazon Prime", category: "shopping", url: "https://www.amazon.com/mc", aliases: ["amazonprime", "amznprime", "primevideo"] },
  { name: "Notion", category: "work", url: "https://www.notion.so/", aliases: ["notion", "노션"] },
  { name: "Figma", category: "work", url: "https://www.figma.com/", aliases: ["figma"] },
  { name: "Adobe", category: "work", url: "https://account.adobe.com/plans", aliases: ["adobe", "어도비"] },
  { name: "Canva", category: "work", url: "https://www.canva.com/settings/billing", aliases: ["canva"] },
  { name: "Microsoft 365", category: "work", url: "https://account.microsoft.com/services", aliases: ["microsoft365", "microsoft*365", "office365", "msbill.info", "microsoft"] },
  { name: "Dropbox", category: "storage", url: "https://www.dropbox.com/account/plan", aliases: ["dropbox"] },
  // Stores bill for many apps at once, so the line alone does not say which one.
  { name: "Apple (App Store · iCloud)", category: "other", url: "https://apps.apple.com/account/subscriptions", aliases: ["apple.com/bill", "apple.combill", "itunes.com", "애플코리아"] },
  { name: "Google Play", category: "other", url: "https://play.google.com/store/account/subscriptions", aliases: ["googleplay", "google*play", "구글플레이", "google*"] },
];

/** Quick picks shown in the form. */
export const QUICK_PICKS = SERVICES.slice(0, 20);

/** Places where subscriptions started inside apps hide from the service's own site. */
export const HIDING_PLACES = [
  { name: "App Store", url: "https://apps.apple.com/account/subscriptions" },
  { name: "Google Play", url: "https://play.google.com/store/account/subscriptions" },
  { name: "PayPal", url: "https://www.paypal.com/myaccount/autopay/" },
];

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

export function findService(text: string): Service | undefined {
  const flat = squash(text);
  return flat ? SERVICES.find((service) => squash(service.name) === flat || service.aliases.some((alias) => flat.includes(alias))) : undefined;
}
