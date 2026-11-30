"use client";

import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { AlbumCropViewport, AlbumEditorOverlays } from "@/components/album-crop-viewport";
import { usePresence } from "@/hooks/use-presence";
import { STICKER_ITEMS } from "@/lib/stickers";
import {
  createPhotoEdit,
  PHOTO_EFFECTS,
  type PhotoEditState,
  type PhotoStickerOverlay,
  type PhotoTextOverlay,
  exportEditedPhoto,
} from "@/lib/photo-editor";

const IMAGE_STICKERS = STICKER_ITEMS.filter((i) => i.type === "image");

export type AlbumEditSlot = {
  id: string;
  source: File;
  previewUrl: string;
  edit: PhotoEditState;
  readyBlob: Blob | null;
};

type Props = {
  slot: AlbumEditSlot;
  index: number;
  total: number;
  onClose: () => void;
  onSave: (next: { edit: PhotoEditState; blob: Blob; previewUrl: string }) => void;
  onPrev?: () => void;
  onNext?: () => void;
};

function newOverlayId() {
  return `ov-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function AlbumPhotoEditor({
  slot,
  index,
  total,
  onClose,
  onSave,
  onPrev,
  onNext,
}: Props) {
  const [edit, setEdit] = useState<PhotoEditState>(() => createPhotoEdit(slot.edit));
  const [sourceUrl] = useState(() => URL.createObjectURL(slot.source));
  const [textDraft, setTextDraft] = useState("");
  const [textColor, setTextColor] = useState("#ffffff");
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [tab, setTab] = useState<"frame" | "effect" | "text" | "sticker">("frame");
  const presence = usePresence(true, 280);
  const dragRef = useRef<{
    kind: "text" | "sticker";
    id?: string;
    startX: number;
    startY: number;
    startOx?: number;
    startOy?: number;
  } | null>(null);
  const previewWrapRef = useRef<HTMLDivElement>(null);
  const editRef = useRef(edit);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    editRef.current = edit;
  }, [edit]);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    return () => URL.revokeObjectURL(sourceUrl);
  }, [sourceUrl]);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  useEffect(() => {
    setEdit(createPhotoEdit(slot.edit));
  }, [slot.id, slot.edit]);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function pointerPos(e: ReactPointerEvent) {
    const el = previewWrapRef.current;
    if (!el) return { x: 0.5, y: 0.5 };
    const r = el.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
    };
  }

  function onPreviewPointerDown(e: ReactPointerEvent) {
    const hitSticker = [...edit.stickers].reverse().find((s) => {
      const p = pointerPos(e);
      return Math.hypot(p.x - s.x, p.y - s.y) < 0.12 * s.scale;
    });
    if (hitSticker) {
      dragRef.current = {
        kind: "sticker",
        id: hitSticker.id,
        startX: e.clientX,
        startY: e.clientY,
        startOx: hitSticker.x,
        startOy: hitSticker.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return true;
    }
    const hitText = [...edit.texts].reverse().find((t) => {
      const p = pointerPos(e);
      return Math.hypot(p.x - t.x, p.y - t.y) < 0.08;
    });
    if (hitText) {
      dragRef.current = {
        kind: "text",
        id: hitText.id,
        startX: e.clientX,
        startY: e.clientY,
        startOx: hitText.x,
        startOy: hitText.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
      return true;
    }
    return false;
  }

  function onPreviewPointerMove(e: ReactPointerEvent) {
    const d = dragRef.current;
    if (!d) return;
    const el = previewWrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = (e.clientX - d.startX) / r.width;
    const dy = (e.clientY - d.startY) / r.height;

    if (d.kind === "text" && d.id != null && d.startOx != null && d.startOy != null) {
      setEdit((prev) => ({
        ...prev,
        texts: prev.texts.map((t) =>
          t.id === d.id
            ? { ...t, x: Math.min(1, Math.max(0, d.startOx! + dx)), y: Math.min(1, Math.max(0, d.startOy! + dy)) }
            : t,
        ),
      }));
      return;
    }
    if (d.kind === "sticker" && d.id != null && d.startOx != null && d.startOy != null) {
      setEdit((prev) => ({
        ...prev,
        stickers: prev.stickers.map((s) =>
          s.id === d.id
            ? { ...s, x: Math.min(1, Math.max(0, d.startOx! + dx)), y: Math.min(1, Math.max(0, d.startOy! + dy)) }
            : s,
        ),
      }));
    }
  }

  function onPreviewPointerUp() {
    dragRef.current = null;
  }

  function addText() {
    const body = textDraft.trim();
    if (!body) return;
    const overlay: PhotoTextOverlay = {
      id: newOverlayId(),
      text: body,
      x: 0.5,
      y: 0.72,
      fontSize: 36,
      color: textColor,
    };
    setEdit((prev) => ({ ...prev, texts: [...prev.texts, overlay] }));
    setTextDraft("");
    setTab("text");
  }

  function addSticker(stickerId: string) {
    const overlay: PhotoStickerOverlay = {
      id: newOverlayId(),
      stickerId,
      x: 0.5,
      y: 0.42,
      scale: 1,
    };
    setEdit((prev) => ({ ...prev, stickers: [...prev.stickers, overlay] }));
    setTab("sticker");
  }

  async function commit(after?: () => void) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const next = createPhotoEdit(editRef.current);
      const blob = await exportEditedPhoto(slot.source, next);
      const url = URL.createObjectURL(blob);
      onSave({ edit: next, blob, previewUrl: url });
      after?.();
    } catch {
      /* keep editor open so the user can retry */
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const zoomLabel = `${Math.round(edit.zoom * 100)}%`;

  return createPortal(
    <div
      className={presence.visible ? "album-editor is-open" : "album-editor"}
      role="dialog"
      aria-modal="true"
      aria-label={`Редактор фото ${index + 1} из ${total}`}
    >
      <header className="album-editor__topbar">
        <button
          type="button"
          className="album-editor__topbtn"
          aria-label="Отмена"
          disabled={busy}
          onClick={onClose}
        >
          ×
        </button>
        <div className="album-editor__title">
          <strong>Фото</strong>
          <span>
            {index + 1} из {total}
          </span>
        </div>
        <button
          type="button"
          className="album-editor__done"
          disabled={busy}
          onClick={() => void commit(onClose)}
        >
          {busy ? "…" : "Готово"}
        </button>
      </header>

      <div className="album-editor__stage">
        <AlbumCropViewport
          ref={previewWrapRef}
          sourceUrl={sourceUrl}
          edit={edit}
          panEnabled
          onPanChange={(panX, panY) => setEdit((p) => ({ ...p, panX, panY }))}
          onOverlayPointerDown={onPreviewPointerDown}
          onOverlayPointerMove={onPreviewPointerMove}
          onOverlayPointerUp={onPreviewPointerUp}
        >
          <AlbumEditorOverlays edit={edit} />
        </AlbumCropViewport>
      </div>

      <div className="album-editor__dock">
        <div className="album-editor__tabs" role="tablist">
          {(
            [
              ["frame", "Кадр"],
              ["effect", "Эффект"],
              ["text", "Текст"],
              ["sticker", "Стикер"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              className={tab === id ? "album-editor__tab is-active" : "album-editor__tab"}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="album-editor__panel">
          {tab === "frame" ? (
            <>
              <div className="album-editor__chips">
                {(
                  [
                    ["4:5", "4:5"],
                    ["1:1", "1:1"],
                    ["16:9", "16:9"],
                    ["original", "Вся фото"],
                  ] as const
                ).map(([a, label]) => (
                  <button
                    key={a}
                    type="button"
                    className={edit.aspect === a ? "album-editor__chip is-active" : "album-editor__chip"}
                    onClick={() => setEdit((p) => ({ ...p, aspect: a, panX: 0.5, panY: 0.5 }))}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <label className="album-editor__range">
                <span className="album-editor__range-head">
                  <span>Масштаб</span>
                  <strong>{zoomLabel}</strong>
                </span>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.01}
                  value={edit.zoom}
                  onChange={(e) => setEdit((p) => ({ ...p, zoom: Number(e.target.value) }))}
                />
              </label>
              <label className="album-editor__range">
                <span className="album-editor__range-head">
                  <span>Кадр: слева → справа</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.005}
                  value={edit.panX}
                  onChange={(e) => setEdit((p) => ({ ...p, panX: Number(e.target.value) }))}
                />
              </label>
              <label className="album-editor__range">
                <span className="album-editor__range-head">
                  <span>Кадр: сверху → снизу</span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.005}
                  value={edit.panY}
                  onChange={(e) => setEdit((p) => ({ ...p, panY: Number(e.target.value) }))}
                />
              </label>
              <p className="album-editor__hint">
                Потяните снимок в рамке — он едет за пальцем. Ползунки выбирают, какая часть фото в кадре.
              </p>
            </>
          ) : null}

          {tab === "effect" ? (
            <div className="album-editor__chips">
              {PHOTO_EFFECTS.map((ef) => (
                <button
                  key={ef.id}
                  type="button"
                  className={edit.effect === ef.id ? "album-editor__chip is-active" : "album-editor__chip"}
                  onClick={() => setEdit((p) => ({ ...p, effect: ef.id }))}
                >
                  {ef.label}
                </button>
              ))}
            </div>
          ) : null}

          {tab === "text" ? (
            <div className="album-editor__text-tools">
              <div className="album-editor__text-row">
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Текст на фото…"
                  value={textDraft}
                  onChange={(e) => setTextDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addText();
                    }
                  }}
                />
                <input type="color" aria-label="Цвет" value={textColor} onChange={(e) => setTextColor(e.target.value)} />
              </div>
              <button type="button" className="btn btn-secondary" onClick={addText}>
                Добавить на фото
              </button>
              {edit.texts.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="album-editor__list-item"
                  onClick={() => setEdit((p) => ({ ...p, texts: p.texts.filter((x) => x.id !== t.id) }))}
                >
                  × {t.text}
                </button>
              ))}
            </div>
          ) : null}

          {tab === "sticker" ? (
            <div className="album-editor__sticker-grid">
              {IMAGE_STICKERS.map((st) => (
                <button
                  key={st.id}
                  type="button"
                  className="album-editor__sticker"
                  aria-label={st.label}
                  onClick={() => addSticker(st.id)}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={st.src} alt="" draggable={false} />
                </button>
              ))}
              {edit.stickers.length ? (
                <button
                  type="button"
                  className="album-editor__reset"
                  onClick={() => setEdit((p) => ({ ...p, stickers: [] }))}
                >
                  Убрать все стикеры
                </button>
              ) : null}
            </div>
          ) : null}
        </div>

        <footer className="album-editor__nav">
          <button
            type="button"
            className="album-editor__nav-btn"
            disabled={!onPrev || busy}
            onClick={() => void commit(onPrev)}
          >
            ‹ Пред.
          </button>
          <button
            type="button"
            className="album-editor__nav-btn album-editor__nav-btn--muted"
            disabled={busy}
            onClick={() => setEdit(createPhotoEdit())}
          >
            Сброс
          </button>
          <button
            type="button"
            className="album-editor__nav-btn"
            disabled={!onNext || busy}
            onClick={() => void commit(onNext)}
          >
            След. ›
          </button>
        </footer>
      </div>
    </div>,
    document.body,
  );
}