import { describe, expect, it } from "vitest";
import { ALBUM_MAX_PHOTOS, buildAlbumFeed } from "@/lib/album-media";
import { computeCropRect, createPhotoEdit, cropPreviewLayout } from "@/lib/photo-editor";

describe("album-media", () => {
  it("limits album batch size constant", () => {
    expect(ALBUM_MAX_PHOTOS).toBe(5);
  });

  it("groups non-adjacent batch rows in feed order", () => {
    const base = {
      caption: "x",
      createdAt: "2026-01-01",
      author: { id: "1", displayName: "A" },
      comments: [],
      commentCount: 0,
    };
    const items = [
      { ...base, id: "a", groupId: "g1", groupIndex: 0, filePath: "/a.jpg" },
      { ...base, id: "x", filePath: "/x.jpg" },
      { ...base, id: "b", groupId: "g1", groupIndex: 1, filePath: "/b.jpg" },
    ];
    const feed = buildAlbumFeed(items);
    expect(feed).toHaveLength(2);
    expect(feed[0]).toMatchObject({ kind: "group", groupId: "g1" });
    expect(feed[1]).toMatchObject({ id: "x" });
  });

  it("groups batch items by groupId", () => {
    const base = {
      caption: "x",
      createdAt: "2026-01-01",
      author: { id: "1", displayName: "A" },
      comments: [],
      commentCount: 0,
    };
    const items = [
      { ...base, id: "a", groupId: "g1", groupIndex: 0, filePath: "/a.jpg" },
      { ...base, id: "b", groupId: "g1", groupIndex: 1, filePath: "/b.jpg" },
      { ...base, id: "c", filePath: "/c.jpg" },
    ];
    const feed = buildAlbumFeed(items);
    expect(feed).toHaveLength(2);
    expect(feed[0]).toMatchObject({ kind: "group", groupId: "g1" });
    expect(feed[1]).toMatchObject({ id: "c" });
  });
});

describe("photo-editor state", () => {
  it("does not mutate the default edit template", () => {
    const a = createPhotoEdit();
    a.texts.push({ id: "t", text: "hi", x: 0.5, y: 0.5, fontSize: 20, color: "#fff" });
    const b = createPhotoEdit();
    expect(b.texts).toEqual([]);
  });
});

describe("photo-editor crop", () => {
  it("maps preview pixels to the same crop rect as export", () => {
    const layout = cropPreviewLayout(1200, 1600, { aspect: "4:5", zoom: 1.4, panX: 0.5, panY: 0.5 }, 280, 350);
    expect(layout.left).toBeLessThanOrEqual(0);
    expect(layout.top).toBeLessThanOrEqual(0);
    expect(layout.imgWidth).toBeGreaterThan(280);
    expect(layout.imgHeight).toBeGreaterThan(350);
  });

  it("panX moves the crop window toward the right of the photo", () => {
    const left = computeCropRect(1200, 800, { aspect: "1:1", zoom: 1, panX: 0, panY: 0.5 });
    const right = computeCropRect(1200, 800, { aspect: "1:1", zoom: 1, panX: 1, panY: 0.5 });
    expect(right.sx).toBeGreaterThan(left.sx);
    expect(left.sw).toBeCloseTo(right.sw);
  });

  it("keeps crop inside image bounds", () => {
    const r = computeCropRect(1200, 1600, {
      aspect: "4:5",
      zoom: 1.2,
      panX: 0.5,
      panY: 0.5,
    });
    expect(r.sx).toBeGreaterThanOrEqual(0);
    expect(r.sy).toBeGreaterThanOrEqual(0);
    expect(r.sx + r.sw).toBeLessThanOrEqual(1200.01);
    expect(r.sy + r.sh).toBeLessThanOrEqual(1600.01);
  });
});