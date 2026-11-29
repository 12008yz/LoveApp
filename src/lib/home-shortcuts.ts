import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";

export type HomeShortcut = {
  href: string;
  label: string;
  emoji: string;
};

const HOME_SHORTCUT_EMOJI: Record<string, string> = {
  "/chat": "💬",
  "/diary": "📔",
  "/album": "🖼️",
  "/pings": "💗",
  "/calendar": "📅",
  "/letters": "💌",
  "/map": "📍",
  "/constellation": "✨",
  "/games": "🎮",
  "/wishlist": "🎁",
  "/purchases": "🛒",
  "/care": "🫶",
  "/mood": "🌈",
  "/settings": "⚙️",
};

/** All app sections from bottom nav + «Ещё», except «Дом». */
export const HOME_SHORTCUTS: HomeShortcut[] = [
  ...PRIMARY_NAV.filter((item) => item.href !== "/home"),
  ...MORE_NAV,
].map(({ href, label }) => ({
  href,
  label,
  emoji: HOME_SHORTCUT_EMOJI[href] ?? "✨",
}));