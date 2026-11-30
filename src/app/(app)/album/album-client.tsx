"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { AlbumPostGallery } from "@/components/album-post-gallery";
import { AlbumUploadComposer } from "@/components/album-upload-composer";
import { ListSkeleton, listEnterStyle } from "@/components/list-motion";
import { MiniProfile } from "@/components/mini-profile";
import { UserAvatar } from "@/components/user-avatar";
import { buildAlbumFeed } from "@/lib/album-media";
import { usePresence } from "@/hooks/use-presence";

type Author = { id: string; displayName: string; avatarPath?: string | null };

type Comment = {
  id: string;
  body: string;
  createdAt: string;
  authorId: string;
  author?: Author | null;
};

type Item = {
  id: string;
  caption: string | null;
  filePath: string;
  createdAt: string;
  groupId?: string | null;
  groupIndex?: number | null;
  author: Author;
  comments: Comment[];
  commentCount: number;
};

function formatWhen(iso: string) {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function AlbumClient({ meId }: { meId: string }) {
  const [items, setItems] = useState<Item[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyComment, setBusyComment] = useState<string | null>(null);
  const [viewer, setViewer] = useState<Item | null>(null);
  const [viewerShown, setViewerShown] = useState<Item | null>(null);
  const [portalReady, setPortalReady] = useState(false);
  const [miniOpen, setMiniOpen] = useState(false);
  const [miniFocus, setMiniFocus] = useState<string | null>(null);
  const viewerPresence = usePresence(Boolean(viewer));

  useEffect(() => {
    if (viewer) setViewerShown(viewer);
  }, [viewer]);

  function openMini(userId: string) {
    setMiniFocus(userId);
    setMiniOpen(true);
  }

  function normalizeItem(raw: Partial<Item> & { id: string }): Item {
    const comments = Array.isArray(raw.comments) ? raw.comments : [];
    return {
      id: raw.id,
      caption: raw.caption ?? null,
      filePath: String(raw.filePath || ""),
      groupId: raw.groupId ?? null,
      groupIndex: raw.groupIndex ?? null,
      createdAt: String(raw.createdAt || new Date().toISOString()),
      author: raw.author || { id: "", displayName: "?" },
      comments,
      commentCount:
        typeof raw.commentCount === "number" ? raw.commentCount : comments.length,
    };
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const mediaRes = await fetch("/api/media");
        const media = await mediaRes.json();
        if (cancelled) return;
        const list = Array.isArray(media.items) ? media.items : [];
        setItems(list.map(normalizeItem));
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPortalReady(true);
  }, []);

  useEffect(() => {
    if (!viewer) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setViewer(null);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [viewer]);

  const feed = useMemo(() => buildAlbumFeed(items), [items]);

  function onPublished(raw: unknown[]) {
    const next = raw
      .filter((row): row is Partial<Item> & { id: string } => {
        return Boolean(row && typeof row === "object" && "id" in row && (row as { id?: unknown }).id);
      })
      .map((row) => normalizeItem(row))
      .sort((a, b) => (a.groupIndex ?? 0) - (b.groupIndex ?? 0));
    if (!next.length) return;
    setItems((prev) => [...next, ...prev]);
  }

  async function sendComment(itemId: string) {
    const body = (drafts[itemId] || "").trim();
    if (!body || busyComment) return;
    setError("");
    setBusyComment(itemId);
    try {
      const res = await fetch(`/api/media/${itemId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Не удалось отправить");
        return;
      }
      const comment = json.comment as Comment;
      setDrafts((prev) => ({ ...prev, [itemId]: "" }));
      setItems((prev) =>
        prev.map((item) =>
          item.id === itemId
            ? {
                ...item,
                comments: [...item.comments, comment],
                commentCount: item.commentCount + 1,
              }
            : item,
        ),
      );
      setExpanded((prev) => ({ ...prev, [itemId]: true }));
    } finally {
      setBusyComment(null);
    }
  }

  async function deleteComment(itemId: string, commentId: string) {
    setError("");
    const res = await fetch(`/api/media/${itemId}/comments/${commentId}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setError(json.error || "Не удалось удалить");
      return;
    }
    setItems((prev) =>
      prev.map((item) =>
        item.id === itemId
          ? {
              ...item,
              comments: item.comments.filter((c) => c.id !== commentId),
              commentCount: Math.max(0, item.commentCount - 1),
            }
          : item,
      ),
    );
  }

  const albumShown = viewer ?? (viewerPresence.mounted ? viewerShown : null);

  return (
    <div className="album">
      {error ? <p className="error-text">{error}</p> : null}
      <AlbumUploadComposer
        uploading={uploading}
        onUploading={setUploading}
        onError={setError}
        onPublished={onPublished}
      />

      <div className="album-feed">
        {!ready ? <ListSkeleton rows={2} tall /> : null}
        {ready && items.length === 0 ? (
          <p className="muted">Лента пуста — добавьте первое совместное фото.</p>
        ) : null}
        {ready
          ? feed.map((entry, i) => {
              const isGroup = typeof entry === "object" && entry !== null && "kind" in entry && entry.kind === "group";
              const item = isGroup ? entry.items[0]! : (entry as Item);
              const open = Boolean(expanded[item.id]);
              const last = item.comments[item.comments.length - 1];
              const visible = open ? item.comments : last ? [last] : [];
              const key = isGroup ? entry.groupId : item.id;
              return (
                <article
                  key={key}
                  className="album-post list-enter"
                  style={listEnterStyle(i)}
                >
                  <header className="album-post__head">
                    <div className="album-post__who">
                      <UserAvatar
                        name={item.author.displayName}
                        src={item.author.avatarPath}
                        size="sm"
                        onClick={() => openMini(item.author.id)}
                      />
                      <span className="album-post__author">{item.author.displayName}</span>
                    </div>
                    <span className="album-post__meta">
                      {formatWhen(item.createdAt)}
                      {isGroup ? ` · ${entry.items.length} фото` : ""}
                    </span>
                  </header>
                  {isGroup ? (
                    <AlbumPostGallery
                      items={entry.items}
                      onOpen={(shot) => setViewer(entry.items.find((x) => x.id === shot.id) ?? item)}
                    />
                  ) : (
                    <button
                      type="button"
                      className="album-post__shot-btn"
                      onClick={() => setViewer(item)}
                      aria-label="Открыть фото"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className="album-post__shot"
                        src={item.filePath}
                        alt={item.caption || "Фото"}
                        loading={i < 2 ? "eager" : "lazy"}
                        decoding="async"
                        fetchPriority={i === 0 ? "high" : "auto"}
                      />
                    </button>
                  )}
                  <div className="album-post__body">
                    {item.caption ? (
                      <p className="album-post__caption">{item.caption}</p>
                    ) : null}

                    {item.commentCount > 1 && !open ? (
                      <button
                        type="button"
                        className="album-post__more"
                        onClick={() =>
                          setExpanded((prev) => ({ ...prev, [item.id]: true }))
                        }
                      >
                        Посмотреть все комментарии ({item.commentCount})
                      </button>
                    ) : null}

                    {open && item.commentCount > 1 ? (
                      <button
                        type="button"
                        className="album-post__more"
                        onClick={() =>
                          setExpanded((prev) => ({ ...prev, [item.id]: false }))
                        }
                      >
                        Свернуть
                      </button>
                    ) : null}

                    {visible.length > 0 ? (
                      <ul className="album-comments">
                        {visible.map((c) => {
                          const mine = c.authorId === meId || c.author?.id === meId;
                          const name = c.author?.displayName || "…";
                          return (
                            <li key={c.id} className="album-comments__item">
                              <UserAvatar
                                name={name}
                                src={c.author?.avatarPath}
                                size="sm"
                                className="album-comments__avatar"
                                onClick={() => openMini(c.author?.id || c.authorId)}
                              />
                              <div className="album-comments__bubble">
                                <p>
                                  <strong>{name}</strong> {c.body}
                                </p>
                              </div>
                              {mine ? (
                                <button
                                  type="button"
                                  className="album-comments__del"
                                  aria-label="Удалить комментарий"
                                  onClick={() => void deleteComment(item.id, c.id)}
                                >
                                  ×
                                </button>
                              ) : null}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}

                    <div className="album-comment-form">
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Написать комментарий…"
                        value={drafts[item.id] || ""}
                        onChange={(e) =>
                          setDrafts((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            void sendComment(item.id);
                          }
                        }}
                      />
                      <button
                        type="button"
                        className="btn btn-primary album-comment-form__send"
                        disabled={
                          busyComment === item.id || !(drafts[item.id] || "").trim()
                        }
                        onClick={() => void sendComment(item.id)}
                      >
                        →
                      </button>
                    </div>
                  </div>
                </article>
              );
            })
          : null}
      </div>

      {portalReady && albumShown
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
                onClick={() => setViewer(null)}
              />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                className="album-viewer__img"
                src={albumShown.filePath}
                alt={albumShown.caption || "Фото"}
                decoding="async"
                fetchPriority="high"
              />
              <button
                type="button"
                className="album-viewer__close"
                aria-label="Закрыть"
                onClick={() => setViewer(null)}
              >
                ×
              </button>
              {albumShown.caption ? (
                <p className="album-viewer__caption">{albumShown.caption}</p>
              ) : null}
            </div>,
            document.body,
          )
        : null}

      <MiniProfile
        open={miniOpen}
        focusUserId={miniFocus}
        onClose={() => setMiniOpen(false)}
        onProfileUpdated={(user) => {
          const patchAuthor = (a?: Author | null): Author | null | undefined => {
            if (!a || a.id !== user.id) return a;
            return {
              ...a,
              displayName: user.displayName,
              avatarPath: user.avatarPath,
            };
          };
          setItems((prev) =>
            prev.map((item) => ({
              ...item,
              author: patchAuthor(item.author) || item.author,
              comments: item.comments.map((c) => {
                const mine = c.authorId === user.id || c.author?.id === user.id;
                if (!mine) return c;
                return {
                  ...c,
                  author: {
                    id: user.id,
                    displayName: user.displayName,
                    avatarPath: user.avatarPath,
                  },
                };
              }),
            })),
          );
          setViewer((v) => {
            if (!v) return v;
            const author = patchAuthor(v.author);
            return author ? { ...v, author } : v;
          });
        }}
      />
    </div>
  );
}
