import type { CSSProperties } from "react";

export type HomeSceneSticker = {
  src: string;
  label: string;
};

export type HomeScenePosition = {
  top?: number;
  left?: number;
  right?: number;
  bottom?: number;
  size: "sm" | "lg";
  center?: boolean;
};

export type HomeSceneDrift = "drift-a" | "drift-b" | "drift-c" | "drift-d";

export const HOME_SCENE_STICKERS: HomeSceneSticker[] = [
  { src: "/stickers/cute/spark-love.svg", label: "Звёздочка" },
  { src: "/stickers/cute/heart-glow.svg", label: "Сердечко" },
  { src: "/stickers/cute/moon-kiss.svg", label: "Луна" },
  { src: "/stickers/cute/cozy-home.svg", label: "Домик" },
  { src: "/stickers/cute/bear-hug.svg", label: "Мишка" },
  { src: "/stickers/cute/cat-blush.svg", label: "Котик" },
  { src: "/stickers/cute/bouquet.svg", label: "Букет" },
  { src: "/stickers/cute/coffee-date.svg", label: "Кофе" },
  { src: "/stickers/cute/love-letter.svg", label: "Письмо" },
  { src: "/stickers/cute/ring.svg", label: "Кольцо" },
  { src: "/stickers/cute/high-five.svg", label: "Дай пять" },
  { src: "/stickers/cute/sleepy.svg", label: "Соня" },
];

export const HOME_SCENE_POSITIONS: HomeScenePosition[] = [
  { top: 10, left: 8, size: "sm" },
  { top: 14, right: 9, size: "sm" },
  { top: 30, left: 4, size: "sm" },
  { top: 26, right: 5, size: "sm" },
  { bottom: 22, left: 8, size: "sm" },
  { bottom: 18, right: 10, size: "sm" },
  { bottom: 34, left: 24, size: "sm" },
  { top: 42, left: 32, size: "sm" },
  { top: 50, left: 50, size: "lg", center: true },
  { top: 46, left: 50, size: "lg", center: true },
  { bottom: 28, right: 28, size: "sm" },
  { top: 18, left: 42, size: "sm" },
];

export const HOME_SCENE_DRIFTS: HomeSceneDrift[] = ["drift-a", "drift-b", "drift-c", "drift-d"];

export const HOME_SCENE_SLOT_COUNT = 4;

export const HOME_SCENE_ROTATE_MS = 11_000;

function pickRandom<T>(items: readonly T[], exclude?: T): T {
  const pool = exclude != null ? items.filter((x) => x !== exclude) : [...items];
  return pool[Math.floor(Math.random() * pool.length)]!;
}

export function pickStickerIndex(used: ReadonlySet<number>, avoid?: number): number {
  const indices = HOME_SCENE_STICKERS.map((_, i) => i).filter((i) => !used.has(i) && i !== avoid);
  const pool = indices.length ? indices : HOME_SCENE_STICKERS.map((_, i) => i).filter((i) => i !== avoid);
  return pool[Math.floor(Math.random() * pool.length)] ?? 0;
}

export function pickPositionIndex(used: ReadonlySet<number>, avoid?: number): number {
  const indices = HOME_SCENE_POSITIONS.map((_, i) => i).filter((i) => !used.has(i) && i !== avoid);
  const pool = indices.length ? indices : HOME_SCENE_POSITIONS.map((_, i) => i).filter((i) => i !== avoid);
  return pool[Math.floor(Math.random() * pool.length)] ?? 0;
}

export function pickDrift(avoid?: HomeSceneDrift): HomeSceneDrift {
  return pickRandom(HOME_SCENE_DRIFTS, avoid);
}

export function positionStyle(pos: HomeScenePosition): CSSProperties {
  const style: CSSProperties = {};
  if (pos.top != null) style.top = `${pos.top}%`;
  if (pos.left != null) style.left = `${pos.left}%`;
  if (pos.right != null) style.right = `${pos.right}%`;
  if (pos.bottom != null) style.bottom = `${pos.bottom}%`;
  return style;
}

/** Fixed layout so SSR and the first client paint match (no Math.random). */
export function createDeterministicInitialSlots(): {
  stickerIdx: number;
  posIdx: number;
  drift: HomeSceneDrift;
}[] {
  const pairs: { stickerIdx: number; posIdx: number; drift: HomeSceneDrift }[] = [
    { stickerIdx: 0, posIdx: 0, drift: "drift-a" },
    { stickerIdx: 1, posIdx: 1, drift: "drift-b" },
    { stickerIdx: 2, posIdx: 4, drift: "drift-c" },
    { stickerIdx: 3, posIdx: 11, drift: "drift-d" },
  ];
  return pairs.slice(0, HOME_SCENE_SLOT_COUNT);
}

export function createInitialSlots(): { stickerIdx: number; posIdx: number; drift: HomeSceneDrift }[] {
  const usedStickers = new Set<number>();
  const usedPos = new Set<number>();
  const slots: { stickerIdx: number; posIdx: number; drift: HomeSceneDrift }[] = [];
  for (let i = 0; i < HOME_SCENE_SLOT_COUNT; i++) {
    const stickerIdx = pickStickerIndex(usedStickers);
    const posIdx = pickPositionIndex(usedPos);
    usedStickers.add(stickerIdx);
    usedPos.add(posIdx);
    slots.push({ stickerIdx, posIdx, drift: pickDrift() });
  }
  return slots;
}

export function nextSlotPair(
  slotIndex: number,
  slots: readonly { stickerIdx: number; posIdx: number }[],
): { stickerIdx: number; posIdx: number; drift: HomeSceneDrift } {
  const usedStickers = new Set(
    slots.map((s, i) => (i === slotIndex ? null : s.stickerIdx)).filter((x): x is number => x != null),
  );
  const usedPos = new Set(
    slots.map((s, i) => (i === slotIndex ? null : s.posIdx)).filter((x): x is number => x != null),
  );
  const cur = slots[slotIndex];
  const stickerIdx = pickStickerIndex(usedStickers, cur?.stickerIdx);
  const posIdx = pickPositionIndex(usedPos, cur?.posIdx);
  return { stickerIdx, posIdx, drift: pickDrift() };
}