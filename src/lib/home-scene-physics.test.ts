import { describe, expect, it } from "vitest";
import {
  cueVelocity,
  findSpawnPoint,
  layoutPoint,
  POOL_MIN_CUE_PULL,
  stepPool,
  type PoolBody,
} from "@/lib/home-scene-physics";

function body(partial: Partial<PoolBody> & Pick<PoolBody, "x" | "y">): PoolBody {
  return { vx: 0, vy: 0, r: 20, ...partial };
}

describe("home-scene-physics", () => {
  it("layoutPoint uses top-left as the bubble origin unless center", () => {
    expect(layoutPoint(200, 100, { top: 10, left: 8, size: "sm" }, 40)).toEqual({
      x: 16 + 20,
      y: 10 + 20,
    });
    expect(layoutPoint(200, 100, { bottom: 20, right: 10, size: "sm" }, 40)).toEqual({
      x: 200 - 20 - 20,
      y: 100 - 20 - 20,
    });
    expect(layoutPoint(200, 100, { top: 50, left: 50, size: "lg", center: true }, 80)).toEqual({
      x: 100,
      y: 50,
    });
  });

  it("cueVelocity shoots opposite the pull and ignores tiny drags", () => {
    expect(cueVelocity(3, 0)).toEqual({ vx: 0, vy: 0 });
    const shot = cueVelocity(POOL_MIN_CUE_PULL + 40, 0);
    expect(shot.vx).toBeLessThan(0);
    expect(shot.vy).toBeCloseTo(0);
  });

  it("walls reverse inbound velocity", () => {
    const balls = [body({ x: 22, y: 50, vx: -200, r: 20 })];
    stepPool(balls, 200, 100, 1 / 60, [true]);
    expect(balls[0]!.x).toBeGreaterThanOrEqual(20);
    expect(balls[0]!.vx).toBeGreaterThan(0);
  });

  it("overlapping balls push apart and transfer momentum", () => {
    const a = body({ x: 80, y: 50, vx: 300, r: 20 });
    const b = body({ x: 110, y: 50, vx: 0, r: 20 });
    stepPool([a, b], 400, 100, 1 / 60, [true, true]);
    expect(b.x - a.x).toBeGreaterThanOrEqual(39);
    expect(b.vx).toBeGreaterThan(0);
    expect(a.vx).toBeLessThan(300);
  });

  it("findSpawnPoint stays clear of other balls", () => {
    const others = [body({ x: 40, y: 40, r: 24 }), body({ x: 160, y: 40, r: 24 })];
    const spawn = findSpawnPoint(others, 200, 120, 24, -1);
    for (const o of others) {
      expect(Math.hypot(o.x - spawn.x, o.y - spawn.y)).toBeGreaterThan(o.r + 24);
    }
  });
});
