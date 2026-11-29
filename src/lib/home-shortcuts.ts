import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";

export type HomeShortcut = {
  href: string;
  label: string;
  icon: string;
};

/** Bump when home-tile SVGs change (cache bust on CDN / browser). */
export const HOME_TILE_ICON_VERSION = "3";

const HOME_TILE_ICON: Record<string, string> = {
  "/chat": "chat.svg",
  "/diary": "diary.svg",
  "/album": "album.svg",
  "/pings": "pings.svg",
  "/calendar": "calendar.svg",
  "/letters": "letters.svg",
  "/map": "map.svg",
  "/constellation": "constellation.svg",
  "/games": "games.svg",
  "/wishlist": "wishlist.svg",
  "/purchases": "purchases.svg",
  "/ideas": "ideas.svg",
  "/care": "care.svg",
  "/mood": "mood.svg",
  "/settings": "settings.svg",
};

function homeTileIcon(file: string): string {
  return `/stickers/home-tiles/${file}?v=${HOME_TILE_ICON_VERSION}`;
}

/** All app sections from bottom nav + «Ещё», except «Дом». */
export const HOME_SHORTCUTS: HomeShortcut[] = [
  ...PRIMARY_NAV.filter((item) => item.href !== "/home"),
  ...MORE_NAV,
].map(({ href, label }) => ({
  href,
  label,
  icon: homeTileIcon(HOME_TILE_ICON[href] ?? "constellation.svg"),
}));