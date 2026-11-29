import type { HomeScenePosition } from "@/lib/home-scene-pool";

export type PoolBody = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
};

export const POOL_FRICTION = 2.4;
export const POOL_RESTITUTION = 0.86;
export const POOL_WALL_RESTITUTION = 0.72;
export const POOL_STOP_SPEED = 12;
export const POOL_MAX_SPEED = 980;
export const POOL_MAX_CUE_PULL = 128;
export const POOL_MAX_CUE_SPEED = 760;
export const POOL_MIN_CUE_PULL = 14;

export function layoutPoint(
  width: number,
  height: number,
  pos: HomeScenePosition,
  diameter: number,
): { x: number; y: number } {
  const half = diameter / 2;
  let x: number;
  let y: number;

  if (pos.center) {
    x = pos.left != null ? (pos.left / 100) * width : width / 2;
    y = pos.top != null ? (pos.top / 100) * height : height / 2;
  } else {
    if (pos.left != null) x = (pos.left / 100) * width + half;
    else if (pos.right != null) x = width - (pos.right / 100) * width - half;
    else x = width / 2;

    if (pos.top != null) y = (pos.top / 100) * height + half;
    else if (pos.bottom != null) y = height - (pos.bottom / 100) * height - half;
    else y = height / 2;
  }

  return {
    x: clamp(x, half, Math.max(half, width - half)),
    y: clamp(y, half, Math.max(half, height - half)),
  };
}

export function cueVelocity(pullX: number, pullY: number): { vx: number; vy: number } {
  const len = Math.hypot(pullX, pullY);
  if (len < POOL_MIN_CUE_PULL) return { vx: 0, vy: 0 };
  const pull = Math.min(len, POOL_MAX_CUE_PULL);
  const speed = (pull / POOL_MAX_CUE_PULL) * POOL_MAX_CUE_SPEED;
  return {
    vx: (-pullX / len) * speed,
    vy: (-pullY / len) * speed,
  };
}

export function isMoving(body: PoolBody): boolean {
  return Math.hypot(body.vx, body.vy) > POOL_STOP_SPEED;
}

export function anyMoving(bodies: readonly PoolBody[]): boolean {
  return bodies.some(isMoving);
}

export function findSpawnPoint(
  bodies: readonly PoolBody[],
  width: number,
  height: number,
  radius: number,
  skipIndex: number,
): { x: number; y: number } {
  const pad = radius + 4;
  const candidates: { x: number; y: number }[] = [
    { x: width * 0.22, y: height * 0.28 },
    { x: width * 0.78, y: height * 0.3 },
    { x: width * 0.2, y: height * 0.72 },
    { x: width * 0.8, y: height * 0.7 },
    { x: width * 0.5, y: height * 0.5 },
    { x: width * 0.38, y: height * 0.22 },
    { x: width * 0.62, y: height * 0.78 },
  ];

  for (const c of candidates) {
    const x = clamp(c.x, pad, width - pad);
    const y = clamp(c.y, pad, height - pad);
    if (isClear(bodies, skipIndex, x, y, radius)) return { x, y };
  }

  for (let i = 0; i < 24; i++) {
    const x = pad + ((i * 97) % Math.max(1, width - pad * 2));
    const y = pad + ((i * 53) % Math.max(1, height - pad * 2));
    if (isClear(bodies, skipIndex, x, y, radius)) return { x, y };
  }

  return { x: width / 2, y: height / 2 };
}

export function stepPool(
  bodies: PoolBody[],
  width: number,
  height: number,
  dt: number,
  motionActive: readonly boolean[],
  collideActive: readonly boolean[] = motionActive,
): void {
  const t = Math.min(0.032, Math.max(0, dt));
  const damp = Math.exp(-POOL_FRICTION * t);

  for (let i = 0; i < bodies.length; i++) {
    const b = bodies[i]!;
    if (!motionActive[i]) {
      b.vx = 0;
      b.vy = 0;
      continue;
    }
    b.vx *= damp;
    b.vy *= damp;
    const speed = Math.hypot(b.vx, b.vy);
    if (speed > POOL_MAX_SPEED) {
      const k = POOL_MAX_SPEED / speed;
      b.vx *= k;
      b.vy *= k;
    }
    if (speed < POOL_STOP_SPEED) {
      b.vx = 0;
      b.vy = 0;
    }
    b.x += b.vx * t;
    b.y += b.vy * t;
    bounceWalls(b, width, height);
  }

  for (let i = 0; i < bodies.length; i++) {
    if (!collideActive[i]) continue;
    for (let j = i + 1; j < bodies.length; j++) {
      if (!collideActive[j]) continue;
      collide(bodies[i]!, bodies[j]!);
    }
  }
}

function bounceWalls(b: PoolBody, width: number, height: number): void {
  if (b.x < b.r) {
    b.x = b.r;
    b.vx = Math.abs(b.vx) * POOL_WALL_RESTITUTION;
  } else if (b.x > width - b.r) {
    b.x = width - b.r;
    b.vx = -Math.abs(b.vx) * POOL_WALL_RESTITUTION;
  }
  if (b.y < b.r) {
    b.y = b.r;
    b.vy = Math.abs(b.vy) * POOL_WALL_RESTITUTION;
  } else if (b.y > height - b.r) {
    b.y = height - b.r;
    b.vy = -Math.abs(b.vy) * POOL_WALL_RESTITUTION;
  }
}

function collide(a: PoolBody, b: PoolBody): void {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const minDist = a.r + b.r;
  if (dist >= minDist || dist === 0) return;

  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minDist - dist;
  const massA = a.r * a.r;
  const massB = b.r * b.r;
  const inv = 1 / (massA + massB);
  a.x -= nx * overlap * massB * inv;
  a.y -= ny * overlap * massB * inv;
  b.x += nx * overlap * massA * inv;
  b.y += ny * overlap * massA * inv;

  const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (rel > 0) return;

  const impulse = (-(1 + POOL_RESTITUTION) * rel) / (1 / massA + 1 / massB);
  a.vx -= (impulse / massA) * nx;
  a.vy -= (impulse / massA) * ny;
  b.vx += (impulse / massB) * nx;
  b.vy += (impulse / massB) * ny;
}

function isClear(
  bodies: readonly PoolBody[],
  skipIndex: number,
  x: number,
  y: number,
  radius: number,
): boolean {
  for (let i = 0; i < bodies.length; i++) {
    if (i === skipIndex) continue;
    const b = bodies[i]!;
    if (Math.hypot(b.x - x, b.y - y) < b.r + radius + 8) return false;
  }
  return true;
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}
