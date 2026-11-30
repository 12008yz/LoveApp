"use client";

import { useEffect, useMemo, useState } from "react";

type Shot = {
  id: string;
  filePath: string;
  caption?: string | null;
};

export function AlbumPostGallery({
  items,
  onOpen,
}: {
  items: Shot[];
  onOpen: (item: Shot) => void;
}) {
  const [index, setIndex] = useState(0);
  const active = items[index] ?? items[0];

  const slideKey = useMemo(() => items.map((i) => i.id).join("|"), [items]);

  useEffect(() => {
    setIndex(0);
  }, [slideKey]);

  if (!active) return null;

  return (
    <div className="album-gallery">
      <button
        type="button"
        className="album-post__shot-btn"
        onClick={() => onOpen(active)}
        aria-label="Открыть фото"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          className="album-post__shot"
          src={active.filePath}
          alt={active.caption || "Фото"}
          loading="eager"
          decoding="async"
        />
      </button>
      {items.length > 1 ? (
        <>
          <div className="album-gallery__dots" role="tablist" aria-label="Фото в серии">
            {items.map((item, i) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Фото ${i + 1}`}
                className={i === index ? "album-gallery__dot is-active" : "album-gallery__dot"}
                onClick={() => setIndex(i)}
              />
            ))}
          </div>
          <div className="album-gallery__nav">
            <button
              type="button"
              className="album-gallery__arrow"
              disabled={index <= 0}
              aria-label="Предыдущее"
              onClick={() => setIndex(Math.max(0, index - 1))}
            >
              ‹
            </button>
            <span className="album-gallery__count">
              {index + 1}/{items.length}
            </span>
            <button
              type="button"
              className="album-gallery__arrow"
              disabled={index >= items.length - 1}
              aria-label="Следующее"
              onClick={() => {
                const next = Math.min(items.length - 1, index + 1);
                setIndex(next);
              }}
            >
              ›
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}