"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { AlbumPhotoEditor, type AlbumEditSlot } from "@/components/album-photo-editor";
import { ALBUM_MAX_PHOTOS } from "@/lib/album-media";
import { createPhotoEdit, exportEditedPhoto } from "@/lib/photo-editor";

function newSlotId() {
  return `slot-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

type Props = {
  uploading: boolean;
  onError: (msg: string) => void;
  onPublished: (items: unknown[]) => void;
  onUploading: (v: boolean) => void;
};

export function AlbumUploadComposer({ uploading, onError, onPublished, onUploading }: Props) {
  const [slots, setSlots] = useState<AlbumEditSlot[]>([]);
  const [caption, setCaption] = useState("");
  const [editorIndex, setEditorIndex] = useState<number | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      for (const s of slots) URL.revokeObjectURL(s.previewUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function addFiles(fileList: FileList | null) {
    if (!fileList?.length) return;
    onError("");
    const room = Math.max(0, ALBUM_MAX_PHOTOS - slots.length);
    const take = Array.from(fileList)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, room);
    if (!take.length) {
      if (room === 0) onError(`Максимум ${ALBUM_MAX_PHOTOS} фото за раз`);
      return;
    }
    if (fileList.length > take.length) {
      onError(`Добавлено ${take.length} из ${fileList.length} — максимум ${ALBUM_MAX_PHOTOS}`);
    }
    const next: AlbumEditSlot[] = [];
    for (const file of take) {
      const previewUrl = URL.createObjectURL(file);
      const blob = await exportEditedPhoto(file, createPhotoEdit());
      const bakedUrl = URL.createObjectURL(blob);
      URL.revokeObjectURL(previewUrl);
      next.push({
        id: newSlotId(),
        source: file,
        previewUrl: bakedUrl,
        edit: createPhotoEdit(),
        readyBlob: blob,
      });
    }
    setSlots((prev) => [...prev, ...next].slice(0, ALBUM_MAX_PHOTOS));
    if (inputRef.current) inputRef.current.value = "";
  }

  function removeSlot(id: string) {
    setSlots((prev) => {
      const idx = prev.findIndex((s) => s.id === id);
      const victim = prev[idx];
      if (victim) URL.revokeObjectURL(victim.previewUrl);
      setEditorIndex((cur) => {
        if (cur == null) return cur;
        if (idx < 0) return cur;
        if (cur === idx) return null;
        if (cur > idx) return cur - 1;
        return cur;
      });
      return prev.filter((s) => s.id !== id);
    });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    onError("");
    if (!slots.length) {
      onError("Добавьте хотя бы одно фото");
      return;
    }
    if (!caption.trim()) {
      onError("Добавьте подпись к моменту");
      return;
    }
    onUploading(true);
    const fd = new FormData();
    fd.set("caption", caption.trim());
    for (let i = 0; i < slots.length; i++) {
      const slot = slots[i]!;
      const blob = slot.readyBlob ?? (await exportEditedPhoto(slot.source, slot.edit));
      fd.append("files", new File([blob], `album-${i + 1}.jpg`, { type: "image/jpeg" }));
    }
    try {
      const res = await fetch("/api/media", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) {
        onError(json.error || "Ошибка загрузки");
        return;
      }
      const published = Array.isArray(json.items) ? json.items : json.item ? [json.item] : [];
      for (const s of slots) URL.revokeObjectURL(s.previewUrl);
      setSlots([]);
      setCaption("");
      onPublished(published);
    } finally {
      onUploading(false);
    }
  }

  const editorSlot = editorIndex != null ? slots[editorIndex] : null;

  return (
    <form className="album-upload" onSubmit={(e) => void onSubmit(e)}>
      <div className="album-upload__row">
        <label className="album-upload__pick" htmlFor="album-files">
          {slots.length ? `Ещё фото (${slots.length}/${ALBUM_MAX_PHOTOS})` : `Добавить до ${ALBUM_MAX_PHOTOS} фото`}
        </label>
        <input
          ref={inputRef}
          id="album-files"
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={slots.length >= ALBUM_MAX_PHOTOS || uploading}
          onChange={(e) => void addFiles(e.target.files)}
        />
      </div>

      {slots.length ? (
        <ul className="album-upload__slots" aria-label="Выбранные фото">
          {slots.map((slot, i) => (
            <li key={slot.id}>
              <button type="button" className="album-upload__slot" onClick={() => setEditorIndex(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={slot.previewUrl} alt="" />
                <span>Изменить</span>
              </button>
              <button
                type="button"
                className="album-upload__slot-del"
                aria-label="Убрать"
                onClick={() => removeSlot(slot.id)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted album-upload__hint">
          Выберите до {ALBUM_MAX_PHOTOS} снимков. На каждом — кадр, эффект, текст и стикеры.
        </p>
      )}

      <div className="field">
        <label htmlFor="caption" className="sr-only">
          Подпись
        </label>
        <textarea
          id="caption"
          name="caption"
          required
          maxLength={300}
          placeholder="Подпись к моменту…"
          rows={2}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
      </div>
      <button className="btn btn-primary" type="submit" disabled={uploading || !slots.length}>
        {uploading ? "Загрузка…" : slots.length > 1 ? `В ленту · ${slots.length} фото` : "В ленту"}
      </button>

      {editorSlot && editorIndex != null ? (
        <AlbumPhotoEditor
          key={editorSlot.id}
          slot={editorSlot}
          index={editorIndex}
          total={slots.length}
          onClose={() => setEditorIndex(null)}
          onPrev={editorIndex > 0 ? () => setEditorIndex(editorIndex - 1) : undefined}
          onNext={editorIndex < slots.length - 1 ? () => setEditorIndex(editorIndex + 1) : undefined}
          onSave={({ edit, blob, previewUrl }) => {
            const idx = editorIndex;
            setSlots((prev) =>
              prev.map((s, i) => {
                if (i !== idx) return s;
                if (s.previewUrl !== previewUrl) URL.revokeObjectURL(s.previewUrl);
                return { ...s, edit, readyBlob: blob, previewUrl };
              }),
            );
          }}
        />
      ) : null}
    </form>
  );
}