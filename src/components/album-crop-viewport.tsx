"use client";

import {
  forwardRef,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { stickerImageById } from "@/lib/stickers";
import {
  PHOTO_EFFECT_CSS,
  type PhotoCropHandle,
  type PhotoCropRect,
  type PhotoEditState,
  cropRectOnScreen,
  imageFitInBox,
  normalizeCrop,
  resizeCrop,
} from "@/lib/photo-editor";

const VIEW_PAD = 18;

type Props = {
  sourceUrl: string;
  edit: PhotoEditState;
  cropInteractive: boolean;
  onCropChange: (crop: PhotoCropRect) => void;
  onOverlayPointerDown?: (e: ReactPointerEvent) => boolean;
  onOverlayPointerMove?: (e: ReactPointerEvent) => void;
  onOverlayPointerUp?: (e: ReactPointerEvent) => void;
  children?: React.ReactNode;
};

type DragState =
  | { kind: "move"; startX: number; startY: number; crop: PhotoCropRect }
  | { kind: "resize"; handle: PhotoCropHandle; startX: number; startY: number; crop: PhotoCropRect };

export const AlbumCropViewport = forwardRef<HTMLDivElement, Props>(function AlbumCropViewport(
  {
    sourceUrl,
    edit,
    cropInteractive,
    onCropChange,
    onOverlayPointerDown,
    onOverlayPointerMove,
    onOverlayPointerUp,
    children,
  },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState({ w: 0, h: 0 });
  const [box, setBox] = useState({ w: 1, h: 1 });
  const dragRef = useRef<DragState | null>(null);

  useEffect(() => {
    const img = new Image();
    img.onload = () => setNat({ w: img.naturalWidth, h: img.naturalHeight });
    img.src = sourceUrl;
  }, [sourceUrl]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setBox({ w: r.width, h: r.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fit = useMemo(() => {
    const inner = imageFitInBox(
      nat.w,
      nat.h,
      Math.max(1, box.w - VIEW_PAD * 2),
      Math.max(1, box.h - VIEW_PAD * 2),
    );
    return { ...inner, left: inner.left + VIEW_PAD, top: inner.top + VIEW_PAD };
  }, [nat.w, nat.h, box.w, box.h]);
  const screenCrop = useMemo(
    () => cropRectOnScreen(edit.crop, fit),
    [edit.crop, fit],
  );

  function pointerToNorm(clientX: number, clientY: number) {
    const el = wrapRef.current;
    if (!el || fit.dw < 1) return null;
    const r = el.getBoundingClientRect();
    const px = clientX - r.left;
    const py = clientY - r.top;
    const nx = (px - fit.left) / fit.dw;
    const ny = (py - fit.top) / fit.dh;
    return { nx, ny, px, py };
  }

  function hitHandle(px: number, py: number): PhotoCropHandle | null {
    const pad = 28;
    const { left, top, width, height } = screenCrop;
    const points: { id: PhotoCropHandle; x: number; y: number }[] = [
      { id: "tl", x: left, y: top },
      { id: "tr", x: left + width, y: top },
      { id: "bl", x: left, y: top + height },
      { id: "br", x: left + width, y: top + height },
    ];
    for (const p of points) {
      if (Math.abs(px - p.x) <= pad && Math.abs(py - p.y) <= pad) return p.id;
    }
    return null;
  }

  function insideCrop(px: number, py: number) {
    const { left, top, width, height } = screenCrop;
    return px >= left && px <= left + width && py >= top && py <= top + height;
  }

  function onPointerDown(e: ReactPointerEvent) {
    const p = pointerToNorm(e.clientX, e.clientY);
    if (!p) return;

    if (cropInteractive) {
      const handle = hitHandle(p.px, p.py);
      if (handle) {
        dragRef.current = {
          kind: "resize",
          handle,
          startX: p.nx,
          startY: p.ny,
          crop: edit.crop,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
        return;
      }
    }

    if (onOverlayPointerDown?.(e)) return;

    if (cropInteractive && insideCrop(p.px, p.py)) {
      dragRef.current = {
        kind: "move",
        startX: p.nx,
        startY: p.ny,
        crop: edit.crop,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  }

  function onPointerMove(e: ReactPointerEvent) {
    onOverlayPointerMove?.(e);
    const d = dragRef.current;
    if (!d) return;
    const p = pointerToNorm(e.clientX, e.clientY);
    if (!p) return;

    if (d.kind === "move") {
      const dx = p.nx - d.startX;
      const dy = p.ny - d.startY;
      onCropChange(
        normalizeCrop({
          x: d.crop.x + dx,
          y: d.crop.y + dy,
          w: d.crop.w,
          h: d.crop.h,
        }),
      );
      return;
    }

    onCropChange(resizeCrop(d.crop, d.handle, p.nx - d.startX, p.ny - d.startY));
  }

  function onPointerUp(e: ReactPointerEvent) {
    onOverlayPointerUp?.(e);
    dragRef.current = null;
  }

  function setWrap(el: HTMLDivElement | null) {
    wrapRef.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  }

  return (
    <div
      ref={setWrap}
      className="album-editor__canvas"
      data-crop-active={cropInteractive ? "true" : "false"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="album-editor__img-fit"
        src={sourceUrl}
        alt=""
        draggable={false}
        style={{
          filter: PHOTO_EFFECT_CSS[edit.effect],
          width: fit.dw,
          height: fit.dh,
          left: fit.left,
          top: fit.top,
        }}
      />
      <div
        className="album-editor__crop-box"
        style={{
          left: screenCrop.left,
          top: screenCrop.top,
          width: screenCrop.width,
          height: screenCrop.height,
        }}
      >
        <span className="album-editor__crop-grid" aria-hidden />
        {cropInteractive ? (
          <>
            {(["tl", "tr", "bl", "br"] as const).map((h) => (
              <span key={h} className={`album-editor__crop-handle album-editor__crop-handle--${h}`} />
            ))}
          </>
        ) : null}
        <div className="album-editor__overlays">{children}</div>
      </div>
    </div>
  );
});

export function AlbumEditorOverlays({ edit }: { edit: PhotoEditState }) {
  return (
    <>
      {edit.texts.map((t) => (
        <span
          key={t.id}
          className="album-editor__overlay-text"
          style={{
            left: `${t.x * 100}%`,
            top: `${t.y * 100}%`,
            color: t.color,
            fontSize: `${(t.fontSize / 4.8).toFixed(3)}cqw`,
          }}
        >
          {t.text}
        </span>
      ))}
      {edit.stickers.map((s) => {
        const src = stickerImageById(s.stickerId)?.src;
        if (!src) return null;
        const size = 18 * s.scale;
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={s.id}
            className="album-editor__overlay-sticker"
            src={src ?? ""}
            alt=""
            draggable={false}
            style={{
              left: `${s.x * 100}%`,
              top: `${s.y * 100}%`,
              width: `${size}%`,
            }}
          />
        );
      })}
    </>
  );
}