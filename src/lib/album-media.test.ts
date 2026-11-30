import { describe, expect, it } from "vitest";
import { ALBUM_MAX_PHOTOS, buildAlbumFeed } from "@/lib/album-media";
import {
  createPhotoEdit,
  cropPixelsFromEdit,
  cropPreset,
  cropRectOnScreen,
  imageFitInBox,
  MIN_CROP_FRAC,
  normalizeCrop,
  resizeCrop,
} from "@/lib/photo-editor";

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
  it("defaults to the full photo", () => {
    const edit = createPhotoEdit();
    const px = cropPixelsFromEdit(1200, 1600, edit.crop);
    expect(px).toMatchObject({ sx: 0, sy: 0, sw: 1200, sh: 1600 });
  });

  it("does not mutate the default crop", () => {
    const a = createPhotoEdit();
    a.crop.x = 0.4;
    expect(createPhotoEdit().crop.x).toBe(0);
  });

  it("places crop box over contained image in preview", () => {
    const fit = imageFitInBox(1200, 1600, 280, 350);
    const box = cropRectOnScreen({ x: 0.1, y: 0.1, w: 0.8, h: 0.8 }, fit);
    expect(box.left).toBeGreaterThanOrEqual(fit.left);
    expect(box.top).toBeGreaterThanOrEqual(fit.top);
    expect(box.left + box.width).toBeLessThanOrEqual(fit.left + fit.dw + 0.01);
  });

  it("keeps crop inside image bounds", () => {
    const r = normalizeCrop({ x: -0.2, y: 0.4, w: 1.5, h: 0.05 });
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.y).toBeGreaterThanOrEqual(0);
    expect(r.x + r.w).toBeLessThanOrEqual(1.001);
    expect(r.h).toBeGreaterThanOrEqual(MIN_CROP_FRAC);
  });

  it("square preset is square in pixels", () => {
    const r = cropPreset("1:1", 1200, 800);
    expect(r.w * 1200).toBeCloseTo(r.h * 800);
    expect(r.x + r.w).toBeLessThanOrEqual(1.001);
  });

  it("full preset uses entire image", () => {
    const r = cropPreset("full", 900, 1200);
    expect(r).toMatchObject({ x: 0, y: 0, w: 1, h: 1 });
  });

  it("unknown image size does not invent a preset crop", () => {
    expect(cropPreset("4:5", 0, 0)).toMatchObject({ x: 0, y: 0, w: 1, h: 1 });
  });

  it("resize keeps the opposite corner and a minimum size", () => {
    const start = { x: 0.2, y: 0.2, w: 0.5, h: 0.5 };
    const next = resizeCrop(start, "br", 0.2, 0.1);
    expect(next.x).toBeCloseTo(0.2);
    expect(next.y).toBeCloseTo(0.2);
    expect(next.w).toBeCloseTo(0.7);
    expect(next.h).toBeCloseTo(0.6);

    const tiny = resizeCrop(start, "tl", 0.9, 0.9);
    expect(tiny.w).toBeGreaterThanOrEqual(MIN_CROP_FRAC);
    expect(tiny.h).toBeGreaterThanOrEqual(MIN_CROP_FRAC);
    expect(tiny.x + tiny.w).toBeCloseTo(0.7);
    expect(tiny.y + tiny.h).toBeCloseTo(0.7);
  });

  it("skips fit math until the image size is known", () => {
    expect(imageFitInBox(0, 0, 280, 350)).toMatchObject({ dw: 0, dh: 0 });
  });
});