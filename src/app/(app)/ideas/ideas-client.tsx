"use client";

import { FormEvent, useEffect, useState } from "react";
import { ListSkeleton, listEnterStyle } from "@/components/list-motion";

type Idea = {
  id: string;
  title: string;
  body: string | null;
  author: { displayName: string };
};

export function IdeasClient() {
  const [items, setItems] = useState<Idea[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    try {
      const res = await fetch("/api/ideas");
      const json = await res.json();
      setItems(json.items || []);
    } finally {
      setReady(true);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/ideas", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        body: fd.get("body") || undefined,
      }),
    });
    const json = await res.json();
    if (json.item) {
      e.currentTarget.reset();
      setItems((prev) => [json.item, ...prev]);
      return;
    }
    setError(typeof json.error === "string" ? json.error : "Не удалось сохранить");
  }

  async function remove(id: string) {
    const res = await fetch(`/api/ideas/${id}`, { method: "DELETE" });
    if (!res.ok) {
      setError("Не удалось удалить");
      return;
    }
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  return (
    <div className="stack">
      <form className="soft-panel" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="idea-title">Идея</label>
          <input id="idea-title" name="title" required placeholder="Кнопка «скучаю» на главной…" />
        </div>
        <div className="field">
          <label htmlFor="idea-body">Подробнее (необязательно)</label>
          <textarea id="idea-body" name="body" rows={3} placeholder="Как это должно работать для нас двоих" />
        </div>
        {error ? <p className="error-text">{error}</p> : null}
        <button className="btn btn-primary" type="submit">
          Добавить
        </button>
      </form>
      <div className="soft-panel">
        {!ready ? <ListSkeleton rows={3} /> : null}
        {ready && items.length === 0 ? (
          <p className="muted">Пока пусто — запишите первую идею для LoveApp.</p>
        ) : null}
        {ready
          ? items.map((item, i) => (
              <div key={item.id} className="list-item list-enter" style={listEnterStyle(i)}>
                <strong>{item.title}</strong>
                <div className="meta">{item.author.displayName}</div>
                {item.body ? <p style={{ margin: "0.35rem 0 0" }}>{item.body}</p> : null}
                <div className="cta-row" style={{ justifyContent: "flex-start", marginTop: "0.5rem" }}>
                  <button type="button" className="ghost-btn" onClick={() => void remove(item.id)}>
                    Удалить
                  </button>
                </div>
              </div>
            ))
          : null}
      </div>
    </div>
  );
}