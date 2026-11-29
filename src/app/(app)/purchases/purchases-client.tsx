"use client";

import { FormEvent, useEffect, useState } from "react";
import { ListSkeleton, listEnterStyle } from "@/components/list-motion";

type Item = {
  id: string;
  title: string;
  bought: boolean;
  author: { displayName: string };
};

export function PurchasesClient() {
  const [items, setItems] = useState<Item[]>([]);
  const [ready, setReady] = useState(false);

  async function load() {
    try {
      const res = await fetch("/api/purchases");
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
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/purchases", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: fd.get("title") }),
    });
    const json = await res.json();
    if (json.item) {
      e.currentTarget.reset();
      setItems((prev) => [json.item, ...prev]);
    }
  }

  async function toggle(id: string, bought: boolean) {
    const res = await fetch(`/api/purchases/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ bought }),
    });
    const json = await res.json();
    if (json.item) {
      setItems((prev) => prev.map((i) => (i.id === id ? json.item : i)));
    }
  }

  async function remove(id: string) {
    await fetch(`/api/purchases/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  const open = items.filter((i) => !i.bought);
  const done = items.filter((i) => i.bought);

  return (
    <div className="stack">
      <form className="soft-panel" onSubmit={onSubmit}>
        <div className="field">
          <label htmlFor="title">Что купить</label>
          <input id="title" name="title" required placeholder="Молоко, батарейки…" />
        </div>
        <button className="btn btn-primary" type="submit">
          В список
        </button>
      </form>
      <div className="soft-panel">
        {!ready ? <ListSkeleton rows={3} /> : null}
        {ready && items.length === 0 ? <p className="muted">Список пуст — добавьте первую позицию.</p> : null}
        {ready && open.length > 0 ? (
          <>
            <h3 className="ui-h3" style={{ marginTop: 0 }}>
              Нужно взять
            </h3>
            {open.map((item, i) => (
              <div key={item.id} className="list-item list-enter" style={listEnterStyle(i)}>
                <label style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
                  <input type="checkbox" checked={false} onChange={() => void toggle(item.id, true)} />
                  <span>{item.title}</span>
                </label>
                <button type="button" className="ghost-btn" onClick={() => void remove(item.id)}>
                  Удалить
                </button>
              </div>
            ))}
          </>
        ) : null}
        {ready && done.length > 0 ? (
          <>
            <h3 className="ui-h3">Уже взяли</h3>
            {done.map((item, i) => (
              <div key={item.id} className="list-item list-enter muted" style={listEnterStyle(i)}>
                <label style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
                  <input type="checkbox" checked onChange={() => void toggle(item.id, false)} />
                  <span style={{ textDecoration: "line-through" }}>{item.title}</span>
                </label>
                <button type="button" className="ghost-btn" onClick={() => void remove(item.id)}>
                  Удалить
                </button>
              </div>
            ))}
          </>
        ) : null}
      </div>
    </div>
  );
}