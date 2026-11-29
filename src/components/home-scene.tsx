"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  HOME_SCENE_POSITIONS,
  HOME_SCENE_ROTATE_MS,
  HOME_SCENE_STICKERS,
  createDeterministicInitialSlots,
  nextSlotPair,
  positionStyle,
  type HomeSceneDrift,
} from "@/lib/home-scene-pool";

type SlotPhase = "idle" | "popping" | "hidden" | "respawn";

type Slot = {
  stickerIdx: number;
  posIdx: number;
  drift: HomeSceneDrift;
  phase: SlotPhase;
};

const POP_MS = 480;
const HIDDEN_MS = 2200;
const RESPAWN_MS = 520;

function slotToState(init = createDeterministicInitialSlots): Slot[] {
  return init().map((s) => ({ ...s, phase: "idle" as const }));
}

export function HomeScene() {
  const [slots, setSlots] = useState<Slot[]>(() => slotToState());
  const [burstSlot, setBurstSlot] = useState<number | null>(null);
  const [shiftingSlot, setShiftingSlot] = useState<number | null>(null);
  const slotsRef = useRef(slots);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  const timers = useRef<Partial<Record<number, ReturnType<typeof setTimeout>[]>>>({});

  const clearTimers = useCallback((slot: number) => {
    const list = timers.current[slot];
    if (list) {
      for (const t of list) clearTimeout(t);
      delete timers.current[slot];
    }
  }, []);

  const applySlotContent = useCallback((slot: number, swap: { stickerIdx: number; posIdx: number; drift: HomeSceneDrift }) => {
    setSlots((prev) => prev.map((s, i) => (i === slot ? { ...s, ...swap } : s)));
  }, []);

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

  useEffect(() => {
    const tick = setInterval(() => {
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

  return (
    <div className="home-scene" aria-label="Игровые стикеры">
      <div className="home-scene__glow" aria-hidden />
      {slots.map((s, slot) => {
        const sticker = HOME_SCENE_STICKERS[s.stickerIdx]!;
        const pos = HOME_SCENE_POSITIONS[s.posIdx]!;
        const popping = s.phase === "popping";
        const hidden = s.phase === "hidden";
        const respawn = s.phase === "respawn";
        const shifting = shiftingSlot === slot;
        return (
          <button
            key={slot}
            type="button"
            className={[
              "home-scene__bubble",
              pos.size === "lg" ? "home-scene__bubble--lg" : "home-scene__bubble--sm",
              pos.center ? "home-scene__bubble--center" : "",
              popping ? "is-popping" : "",
              hidden ? "is-hidden" : "",
              respawn ? "is-respawn" : "",
              shifting ? "is-shifting" : "",
            ]
              .filter(Boolean)
              .join(" ")}
            style={positionStyle(pos)}
            onClick={() => pop(slot)}
            disabled={s.phase !== "idle"}
            aria-label={`${sticker.label} — лопнуть`}
          >
            {burstSlot === slot ? (
              <span className="home-scene__burst" aria-hidden>
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="home-scene__shard" style={{ ["--shard-i" as string]: i }} />
                ))}
              </span>
            ) : null}
            <span className={`home-scene__drift home-scene__drift--${s.drift}`}>
              <img src={sticker.src} alt="" width={pos.size === "lg" ? 128 : 56} height={pos.size === "lg" ? 128 : 56} decoding="async" draggable={false} />
            </span>
          </button>
        );
      })}
    </div>
  );
}