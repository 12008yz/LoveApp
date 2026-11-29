import { MORE_NAV, PRIMARY_NAV } from "@/lib/constants";

export type HomeShortcut = {
  href: string;
  label: string;
  icon: string;
};

const HOME_TILE_ICON: Record<string, string> = {
  "/chat": "/stickers/home-tiles/chat.svg",
  "/diary": "/stickers/home-tiles/diary.svg",
  "/album": "/stickers/home-tiles/album.svg",
  "/pings": "/stickers/home-tiles/pings.svg",
  "/calendar": "/stickers/home-tiles/calendar.svg",
  "/letters": "/stickers/home-tiles/letters.svg",
  "/map": "/stickers/home-tiles/map.svg",
  "/constellation": "/stickers/home-tiles/constellation.svg",
  "/games": "/stickers/home-tiles/games.svg",
  "/wishlist": "/stickers/home-tiles/wishlist.svg",
  "/purchases": "/stickers/home-tiles/purchases.svg",
  "/care": "/stickers/home-tiles/care.svg",
  "/mood": "/stickers/home-tiles/mood.svg",
  "/settings": "/stickers/home-tiles/settings.svg",
};

/** All app sections from bottom nav + «Ещё», except «Дом». */
export const HOME_SHORTCUTS: HomeShortcut[] = [
  ...PRIMARY_NAV.filter((item) => item.href !== "/home"),
  ...MORE_NAV,
].map(({ href, label }) => ({
  href,
  label,
  icon: HOME_TILE_ICON[href] ?? "/stickers/home-tiles/constellation.svg",
}));