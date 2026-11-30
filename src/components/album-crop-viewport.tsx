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
  type PhotoEditState,
  cropPreviewLayout,
} from "@/lib/photo-editor";

type Props = {
  sourceUrl: string;
  edit: PhotoEditState;
  panEnabled: boolean;
  onPanChange: (panX: number, panY: number) => void;
  onOverlayPointerDown?: (e: ReactPointerEvent) => boolean;
  onOverlayPointerMove?: (e: ReactPointerEvent) => void;
  onOverlayPointerUp?: (e: ReactPointerEvent) => void;
  children?: React.ReactNode;
};

export const AlbumCropViewport = forwardRef<HTMLDivElement, Props>(function AlbumCropViewport(
  { sourceUrl, edit, panEnabled, onPanChange, onOverlayPointerDown, onOverlayPointerMove, onOverlayPointerUp, children },
  ref,
) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [nat, setNat] = useState({ w: 1, h: 1 });
  const [box, setBox] = useState({ w: 1, h: 1 });
  const dragRef = useRef<{ sx: number; sy: number; panX: number; panY: number } | null>(null);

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

  const layout = useMemo(
    () => cropPreviewLayout(nat.w, nat.h, edit, box.w, box.h),
    [nat.w, nat.h, edit, box.w, box.h],
  );

  function onPointerDown(e: ReactPointerEvent) {
    if (onOverlayPointerDown?.(e)) return;
    if (!panEnabled) return;
    dragRef.current = {
      sx: e.clientX,
      sy: e.clientY,
      panX: edit.panX,
      panY: edit.panY,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: ReactPointerEvent) {
    onOverlayPointerMove?.(e);
    const d = dragRef.current;
    if (!d) return;
    const crop = layout.crop;
    const maxSx = Math.max(0, nat.w - crop.sw);
    const maxSy = Math.max(0, nat.h - crop.sh);
    if (maxSx <= 0 && maxSy <= 0) return;

    const scale = crop.sw > 0 ? box.w / crop.sw : 1;
    const dx = (e.clientX - d.sx) / scale;
    const dy = (e.clientY - d.sy) / scale;

    // Photo follows the finger (same as Photos / Instagram).
    const panX = maxSx > 0 ? Math.min(1, Math.max(0, d.panX - dx / maxSx)) : edit.panX;
    const panY = maxSy > 0 ? Math.min(1, Math.max(0, d.panY - dy / maxSy)) : edit.panY;
    onPanChange(panX, panY);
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

  const aspectAttr = edit.aspect === "original" ? "original" : edit.aspect;

  return (
    <div
      ref={setWrap}
      className="album-editor__preview"
      data-aspect={aspectAttr}
      data-pan-active={panEnabled ? "true" : "false"}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        className="album-editor__img"
        src={sourceUrl}
        alt=""
        draggable={false}
        style={{
          filter: PHOTO_EFFECT_CSS[edit.effect],
          width: layout.imgWidth,
          height: layout.imgHeight,
          left: layout.left,
          top: layout.top,
        }}
      />
      <div className="album-editor__crop-frame" aria-hidden>
        <span className="album-editor__crop-grid" />
      </div>
      <div className="album-editor__overlays">{children}</div>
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
            fontSize: `${t.fontSize * 0.22}px`,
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
            src={src}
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