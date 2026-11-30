"use client";

import { FormEvent, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ListSkeleton, listEnterStyle } from "@/components/list-motion";
import { usePresence } from "@/hooks/use-presence";

type IdeaImage = {
  id: string;
  filePath: string;
};

type Idea = {
  id: string;
  title: string;
  body: string | null;
  author?: { displayName: string };
  images: IdeaImage[];
};

export function IdeasClient() {
  const [items, setItems] = useState<Idea[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previews, setPreviews] = useState<string[]>([]);
  const [viewerSrc, setViewerSrc] = useState<string | null>(null);
  const [viewerShown, setViewerShown] = useState<string | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const viewerPresence = usePresence(Boolean(viewerSrc));

  async function load() {
    try {
      const res = await fetch("/api/ideas");
      let json: { items?: Idea[]; error?: string } = {};
      try {
        json = (await res.json()) as typeof json;
      } catch {
        setError("Не удалось загрузить идеи");
        return;
      }
      if (!res.ok) {
        setError(typeof json.error === "string" ? json.error : "Не удалось загрузить идеи");
        return;
      }
      const list = (json.items || []) as Idea[];
      setItems(list.map((item) => ({ ...item, images: item.images ?? [] })));
    } catch {
      setError("Не удалось загрузить идеи");
    } finally {
      setReady(true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (viewerSrc) setViewerShown(viewerSrc);
  }, [viewerSrc]);

  useEffect(() => {
    if (!viewerSrc) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setViewerSrc(null);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [viewerSrc]);

  useEffect(() => {
    return () => {
      for (const url of previews) URL.revokeObjectURL(url);
    };
  }, [previews]);

  function onFilesChange(files: FileList | null) {
    for (const url of previews) URL.revokeObjectURL(url);
    if (!files?.length) {
      setPreviews([]);
      return;
    }
    setPreviews(Array.from(files).map((f) => URL.createObjectURL(f)));
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setUploading(true);
    const form = e.currentTarget;
    const fd = new FormData(form);
    try {
      const res = await fetch("/api/ideas", { method: "POST", body: fd });
      let json: { item?: Idea; error?: string } = {};
      try {
        json = (await res.json()) as typeof json;
      } catch {
        setError("Не удалось сохранить — ответ сервера недоступен");
        return;
      }
      if (!res.ok) {
        setError(typeof json.error === "string" ? json.error : "Не удалось сохранить");
        return;
      }
      if (json.item) {
        form.reset();
        for (const url of previews) URL.revokeObjectURL(url);
        setPreviews([]);
        setItems((prev) => [{ ...json.item!, images: json.item!.images ?? [] }, ...prev]);
      }
    } catch {
      setError("Не удалось сохранить");
    } finally {
      setUploading(false);
    }
  }

  async function remove(id: string) {
    try {
      const res = await fetch(`/api/ideas/${id}`, { method: "DELETE" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(typeof json.error === "string" ? json.error : "Не удалось удалить");
        return;
      }
      setItems((prev) => prev.filter((i) => i.id !== id));
    } catch {
      setError("Не удалось удалить");
    }
  }

  return (
    <div className="stack">
      <form className="soft-panel ideas-form" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="idea-title">Идея</label>
          <input id="idea-title" name="title" required placeholder="Кнопка «скучаю» на главной…" />
        </div>
        <div className="field">
          <label htmlFor="idea-body">Подробнее (необязательно)</label>
          <textarea id="idea-body" name="body" rows={3} placeholder="Как это должно работать для нас двоих" />
        </div>
        <div className="field">
          <label htmlFor="idea-images">Картинки (необязательно)</label>
          <p className="muted" style={{ margin: "0.25rem 0 0.5rem", fontSize: "0.85rem" }}>
            До 6 фото, по 5 МБ — скрин, макет или набросок
          </p>
          <div className="ideas-form__pick-row">
            <label className="btn btn-secondary ideas-form__pick" htmlFor="idea-images">
              {previews.length ? "Добавить другие" : "Выбрать фото"}
            </label>
            <input
              id="idea-images"
              name="images"
              type="file"
              accept="image/*"
              multiple
              className="sr-only"
              onChange={(e) => onFilesChange(e.target.files)}
            />
          </div>
          {previews.length > 0 ? (
            <ul className="idea-images idea-images--preview" aria-label="Превью">
              {previews.map((src) => (
                <li key={src}>
                  <button
                    type="button"
                    className="idea-images__open"
                    aria-label="Открыть фото"
                    onClick={() => setViewerSrc(src)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt="" width={96} height={96} />
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        {error ? <p className="error-text">{error}</p> : null}
        <button className="btn btn-primary" type="submit" disabled={uploading}>
          {uploading ? "Загрузка…" : "Добавить"}
        </button>
      </form>
      <div className="soft-panel">
        {!ready ? <ListSkeleton rows={3} /> : null}
        {ready && items.length === 0 && !error ? (
          <p className="muted">Пока пусто — запишите первую идею для LoveApp.</p>
        ) : null}
        {ready
          ? items.map((item, i) => (
              <div key={item.id} className="list-item list-enter" style={listEnterStyle(i)}>
                <strong>{item.title}</strong>
                <div className="meta">{item.author?.displayName ?? "—"}</div>
                {item.body ? <p style={{ margin: "0.35rem 0 0" }}>{item.body}</p> : null}
                {item.images?.length ? (
                  <ul className="idea-images" aria-label="Иллюстрации к идее">
                    {item.images.map((img) => (
                      <li key={img.id}>
                        <button
                          type="button"
                          className="idea-images__open"
                          aria-label="Открыть фото"
                          onClick={() => setViewerSrc(img.filePath)}
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.filePath} alt="" width={120} height={120} loading="lazy" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
                <div className="cta-row" style={{ justifyContent: "flex-start", marginTop: "0.5rem" }}>
                  <button type="button" className="ghost-btn" onClick={() => void remove(item.id)}>
                    Удалить
                  </button>
                </div>
              </div>
            ))
          : null}
      </div>

      {portalReady && viewerShown
        ? createPortal(
            <div
              className={viewerPresence.visible ? "album-viewer is-open" : "album-viewer"}
              role="dialog"
              aria-modal="true"
              aria-label="Просмотр фото"
            >
              <button
                type="button"
                className="album-viewer__backdrop"
                aria-label="Закрыть"
                onClick={() => setViewerSrc(null)}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="album-viewer__img"
                src={viewerShown}
                alt="Иллюстрация к идее"
                decoding="async"
                fetchPriority="high"
              />
              <button
                type="button"
                className="album-viewer__close"
                aria-label="Закрыть"
                onClick={() => setViewerSrc(null)}
              >
                ×
              </button>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}