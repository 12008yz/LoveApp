"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  HOME_SCENE_POSITIONS,
  HOME_SCENE_ROTATE_MS,
  HOME_SCENE_STICKERS,
  createDeterministicInitialSlots,
  nextSlotPair,
  positionStyle,
  type HomeSceneDrift,
} from "@/lib/home-scene-pool";
import {
  anyMoving,
  cueVelocity,
  findSpawnPoint,
  layoutPoint,
  POOL_MAX_CUE_PULL,
  POOL_MIN_CUE_PULL,
  stepPool,
  type PoolBody,
} from "@/lib/home-scene-physics";

type SlotPhase = "idle" | "popping" | "hidden" | "respawn";

type Slot = {
  stickerIdx: number;
  posIdx: number;
  drift: HomeSceneDrift;
  phase: SlotPhase;
};

type Aim = {
  slot: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
};

const POP_MS = 480;
const HIDDEN_MS = 2200;
const RESPAWN_MS = 520;
const AIM_START_PX = 14;

function slotToState(init = createDeterministicInitialSlots): Slot[] {
  return init().map((s) => ({ ...s, phase: "idle" as const }));
}

function bubbleDiameter(el: HTMLElement | null, fallback: number): number {
  const w = el?.offsetWidth ?? 0;
  return w > 0 ? w : fallback;
}

export function HomeScene() {
  const [slots, setSlots] = useState<Slot[]>(() => slotToState());
  const [burstSlot, setBurstSlot] = useState<number | null>(null);
  const [shiftingSlot, setShiftingSlot] = useState<number | null>(null);
  const [physicsOn, setPhysicsOn] = useState(false);
  const [aim, setAim] = useState<Aim | null>(null);
  const slotsRef = useRef(slots);
  const sceneRef = useRef<HTMLDivElement>(null);
  const bubbleRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const bodiesRef = useRef<PoolBody[]>([]);
  const aimingSlot = useRef<number | null>(null);
  const dragOrigin = useRef<{ x: number; y: number } | null>(null);
  const maxDrag = useRef(0);
  const rafRef = useRef(0);
  const lastTs = useRef(0);
  const timers = useRef<Partial<Record<number, ReturnType<typeof setTimeout>[]>>>({});

  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  const applyTransforms = useCallback(() => {
    const bodies = bodiesRef.current;
    for (let i = 0; i < bodies.length; i++) {
      const el = bubbleRefs.current[i];
      const b = bodies[i];
      if (!el || !b) continue;
      el.style.transform = `translate3d(${b.x.toFixed(2)}px, ${b.y.toFixed(2)}px, 0) translate(-50%, -50%)`;
    }
  }, []);

  const seedBodies = useCallback(() => {
    const el = sceneRef.current;
    if (!el) return false;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w < 8 || h < 8) return false;
    bodiesRef.current = slotsRef.current.map((s, i) => {
      const diameter = bubbleDiameter(bubbleRefs.current[i], 56);
      const pos = HOME_SCENE_POSITIONS[s.posIdx]!;
      const point = layoutPoint(w, h, pos, diameter);
      return { x: point.x, y: point.y, vx: 0, vy: 0, r: diameter / 2 };
    });
    return true;
  }, []);

  const clearTimers = useCallback((slot: number) => {
    const list = timers.current[slot];
    if (list) {
      for (const t of list) clearTimeout(t);
      delete timers.current[slot];
    }
  }, []);

  const applySlotContent = useCallback(
    (slot: number, swap: { stickerIdx: number; posIdx: number; drift: HomeSceneDrift }) => {
      setSlots((prev) => prev.map((s, i) => (i === slot ? { ...s, ...swap } : s)));
      const scene = sceneRef.current;
      const body = bodiesRef.current[slot];
      if (!scene || !body) return;
      const diameter = bubbleDiameter(bubbleRefs.current[slot], body.r * 2);
      const spawn = findSpawnPoint(bodiesRef.current, scene.clientWidth, scene.clientHeight, diameter / 2, slot);
      body.x = spawn.x;
      body.y = spawn.y;
      body.vx = 0;
      body.vy = 0;
      body.r = diameter / 2;
      applyTransforms();
    },
    [applyTransforms],
  );

  const reshuffleSlot = useCallback(
    (slot: number, opts?: { fade?: boolean }) => {
      const next = nextSlotPair(slot, slotsRef.current);
      if (opts?.fade) {
        setShiftingSlot(slot);
        window.setTimeout(() => {
          applySlotContent(slot, next);
          window.setTimeout(() => setShiftingSlot(null), 380);
        }, 220);
        return;
      }
      applySlotContent(slot, next);
    },
    [applySlotContent],
  );

  const schedulePop = useCallback(
    (slot: number) => {
      clearTimers(slot);
      setBurstSlot(slot);
      const body = bodiesRef.current[slot];
      if (body) {
        body.vx = 0;
        body.vy = 0;
      }
      const hideTimer = setTimeout(() => {
        setSlots((p) => p.map((s, i) => (i === slot ? { ...s, phase: "hidden" } : s)));
        setBurstSlot(null);
      }, POP_MS);

      const respawnTimer = setTimeout(() => {
        reshuffleSlot(slot);
        setSlots((p) => p.map((s, i) => (i === slot ? { ...s, phase: "respawn" } : s)));
        const idleTimer = setTimeout(() => {
          setSlots((p) => p.map((s, i) => (i === slot ? { ...s, phase: "idle" } : s)));
        }, RESPAWN_MS);
        timers.current[slot] = [idleTimer];
      }, POP_MS + HIDDEN_MS);

      timers.current[slot] = [hideTimer, respawnTimer];
    },
    [clearTimers, reshuffleSlot],
  );

  const pop = useCallback(
    (slot: number) => {
      setSlots((p) => {
        if (p[slot]?.phase !== "idle") return p;
        schedulePop(slot);
        return p.map((s, i) => (i === slot ? { ...s, phase: "popping" } : s));
      });
    },
    [schedulePop],
  );

  const shoot = useCallback((slot: number, pullX: number, pullY: number) => {
    const body = bodiesRef.current[slot];
    if (!body || slotsRef.current[slot]?.phase !== "idle") return;
    if (Math.hypot(pullX, pullY) < POOL_MIN_CUE_PULL) return;
    const { vx, vy } = cueVelocity(pullX, pullY);
    body.vx += vx;
    body.vy += vy;
  }, []);

  const enablePhysics = useCallback(() => {
    if (!seedBodies()) return;
    applyTransforms();
    setPhysicsOn(true);
  }, [applyTransforms, seedBodies]);

  useLayoutEffect(() => {
    if (!physicsOn) {
      enablePhysics();
      return;
    }
    applyTransforms();
  }, [applyTransforms, physicsOn, enablePhysics, slots]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const ro = new ResizeObserver(() => {
      const el = sceneRef.current;
      if (!el) return;
      if (!physicsOn) {
        enablePhysics();
        return;
      }
      const w = el.clientWidth;
      const h = el.clientHeight;
      bodiesRef.current.forEach((b, i) => {
        b.r = bubbleDiameter(bubbleRefs.current[i], b.r * 2) / 2;
        b.x = Math.min(w - b.r, Math.max(b.r, b.x));
        b.y = Math.min(h - b.r, Math.max(b.r, b.y));
      });
      applyTransforms();
    });
    ro.observe(scene);
    return () => ro.disconnect();
  }, [applyTransforms, enablePhysics, physicsOn]);

  useEffect(() => {
    const loop = (ts: number) => {
      const dt = lastTs.current ? Math.min(0.032, (ts - lastTs.current) / 1000) : 1 / 60;
      lastTs.current = ts;
      const scene = sceneRef.current;
      const bodies = bodiesRef.current;
      if (scene && bodies.length) {
        const phases = slotsRef.current.map((s) => s.phase);
        const motionActive = phases.map((p) => p === "idle" || p === "respawn");
        const collideActive = phases.map((p) => p === "idle" || p === "respawn" || p === "popping");
        if (aimingSlot.current != null) motionActive[aimingSlot.current] = false;
        if (anyMoving(bodies) || aimingSlot.current != null) {
          stepPool(bodies, scene.clientWidth, scene.clientHeight, dt, motionActive, collideActive);
          applyTransforms();
        }
      }
      rafRef.current = window.requestAnimationFrame(loop);
    };
    rafRef.current = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafRef.current);
  }, [applyTransforms]);

  useEffect(() => {
    const tick = setInterval(() => {
      if (aimingSlot.current != null) return;
      if (anyMoving(bodiesRef.current)) return;
      const idle = slotsRef.current
        .map((s, i) => (s.phase === "idle" ? i : -1))
        .filter((i) => i >= 0);
      if (!idle.length) return;
      const slot = idle[Math.floor(Math.random() * idle.length)]!;
      reshuffleSlot(slot, { fade: true });
    }, HOME_SCENE_ROTATE_MS);
    return () => clearInterval(tick);
  }, [reshuffleSlot]);

  useEffect(() => {
    const timersRef = timers.current;
    return () => {
      for (const key of Object.keys(timersRef)) {
        clearTimers(Number(key));
      }
    };
  }, [clearTimers]);

  const onPointerDown = (slot: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (slotsRef.current[slot]?.phase !== "idle") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    aimingSlot.current = slot;
    dragOrigin.current = { x: e.clientX, y: e.clientY };
    maxDrag.current = 0;
  };

  const onPointerMove = (slot: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (aimingSlot.current !== slot || !dragOrigin.current) return;
    const scene = sceneRef.current;
    const body = bodiesRef.current[slot];
    if (!scene || !body) return;
    const dx = e.clientX - dragOrigin.current.x;
    const dy = e.clientY - dragOrigin.current.y;
    const dist = Math.hypot(dx, dy);
    maxDrag.current = Math.max(maxDrag.current, dist);
    if (dist < AIM_START_PX) {
      setAim(null);
      return;
    }
    const pull = Math.min(dist, POOL_MAX_CUE_PULL);
    const nx = dx / dist;
    const ny = dy / dist;
    setAim({
      slot,
      x: body.x,
      y: body.y,
      tx: body.x - nx * (pull + 18),
      ty: body.y - ny * (pull + 18),
    });
  };

  const onPointerUp = (slot: number, e: React.PointerEvent<HTMLButtonElement>) => {
    if (aimingSlot.current !== slot) return;
    const origin = dragOrigin.current;
    const dx = origin ? e.clientX - origin.x : 0;
    const dy = origin ? e.clientY - origin.y : 0;
    aimingSlot.current = null;
    dragOrigin.current = null;
    setAim(null);
    if (maxDrag.current < AIM_START_PX) {
      pop(slot);
      return;
    }
    shoot(slot, dx, dy);
  };

  return (
    <div ref={sceneRef} className="home-scene home-scene--pool" aria-label="Мини-пул со стикерами">
      <div className="home-scene__glow" aria-hidden />
      {aim ? (
        <svg className="home-scene__cue" aria-hidden>
          <line className="home-scene__cue-line" x1={aim.x} y1={aim.y} x2={aim.tx} y2={aim.ty} />
          <circle className="home-scene__cue-dot" cx={aim.tx} cy={aim.ty} r="3.5" />
        </svg>
      ) : null}
      {slots.map((s, slot) => {
        const sticker = HOME_SCENE_STICKERS[s.stickerIdx]!;
        const pos = HOME_SCENE_POSITIONS[s.posIdx]!;
        const popping = s.phase === "popping";
        const hidden = s.phase === "hidden";
        const respawn = s.phase === "respawn";
        const shifting = shiftingSlot === slot;
        const aiming = aim?.slot === slot;
        return (
          <button
            key={slot}
            ref={(node) => {
              bubbleRefs.current[slot] = node;
            }}
            type="button"
            className={[
              "home-scene__bubble",
              pos.size === "lg" ? "home-scene__bubble--lg" : "home-scene__bubble--sm",
              pos.center && !physicsOn ? "home-scene__bubble--center" : "",
              physicsOn ? "is-physics" : "",
              popping ? "is-popping" : "",
              hidden ? "is-hidden" : "",
              respawn ? "is-respawn" : "",
              shifting ? "is-shifting" : "",
              aiming ? "is-aiming" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={physicsOn ? undefined : positionStyle(pos)}
            onPointerDown={(e) => onPointerDown(slot, e)}
            onPointerMove={(e) => onPointerMove(slot, e)}
            onPointerUp={(e) => onPointerUp(slot, e)}
            onPointerCancel={() => {
              aimingSlot.current = null;
              dragOrigin.current = null;
              setAim(null);
            }}
            disabled={s.phase !== "idle"}
            aria-label={`${sticker.label} — лопнуть или ударить`}
          >
            {burstSlot === slot ? (
              <span className="home-scene__burst" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="home-scene__shard" style={{ ["--shard-i" as string]: i }} />
                ))}
              </span>
            ) : null}
            <span className={`home-scene__drift home-scene__drift--${s.drift}`}>
              <img
                src={sticker.src}
                alt=""
                width={pos.size === "lg" ? 128 : 56}
                height={pos.size === "lg" ? 128 : 56}
                decoding="async"
                draggable={false}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
