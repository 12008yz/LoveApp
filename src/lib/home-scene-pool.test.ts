import { describe, expect, it } from "vitest";
import {
  HOME_SCENE_POSITIONS,
  HOME_SCENE_SLOT_COUNT,
  HOME_SCENE_STICKERS,
  createDeterministicInitialSlots,
  positionStyle,
} from "@/lib/home-scene-pool";

describe("home-scene-pool", () => {
  it("deterministic initial slots are unique and in range", () => {
    const slots = createDeterministicInitialSlots();
    expect(slots).toHaveLength(HOME_SCENE_SLOT_COUNT);

    const stickerIdx = slots.map((s) => s.stickerIdx);
    const posIdx = slots.map((s) => s.posIdx);
    expect(new Set(stickerIdx).size).toBe(HOME_SCENE_SLOT_COUNT);
    expect(new Set(posIdx).size).toBe(HOME_SCENE_SLOT_COUNT);

    for (const s of slots) {
      expect(s.stickerIdx).toBeGreaterThanOrEqual(0);
      expect(s.stickerIdx).toBeLessThan(HOME_SCENE_STICKERS.length);
      expect(s.posIdx).toBeGreaterThanOrEqual(0);
      expect(s.posIdx).toBeLessThan(HOME_SCENE_POSITIONS.length);
    }
  });

  it("positionStyle maps layout fields to percent strings", () => {
    expect(positionStyle({ top: 10, left: 8, size: "sm" })).toEqual({
      top: "10%",
      left: "8%",
    });
    expect(positionStyle({ bottom: 22, right: 28, size: "sm" })).toEqual({
      bottom: "22%",
      right: "28%",
    });
  });
});