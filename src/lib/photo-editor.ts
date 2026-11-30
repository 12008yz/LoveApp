import { stickerImageById } from "@/lib/stickers";

export type PhotoEffect = "none" | "warm" | "cool" | "vintage" | "mono" | "fade";

export type PhotoCropRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PhotoTextOverlay = {
  id: string;
  text: string;
  x: number;
  y: number;
  fontSize: number;
  color: string;
};

export type PhotoStickerOverlay = {
  id: string;
  stickerId: string;
  x: number;
  y: number;
  scale: number;
};

export type PhotoEditState = {
  effect: PhotoEffect;
  crop: PhotoCropRect;
  texts: PhotoTextOverlay[];
  stickers: PhotoStickerOverlay[];
};

export type PhotoCropPreset = "1:1" | "4:5" | "16:9" | "full";
export type PhotoCropHandle = "tl" | "tr" | "bl" | "br";

export const MIN_CROP_FRAC = 0.12;

export const PHOTO_EFFECTS: { id: PhotoEffect; label: string }[] = [
  { id: "none", label: "Без эффекта" },
  { id: "warm", label: "Тепло" },
  { id: "cool", label: "Холод" },
  { id: "vintage", label: "Винтаж" },
  { id: "mono", label: "Ч/Б" },
  { id: "fade", label: "Мягкий" },
];

export const DEFAULT_PHOTO_EDIT: PhotoEditState = {
  effect: "none",
  crop: { x: 0, y: 0, w: 1, h: 1 },
  texts: [],
  stickers: [],
};

export function normalizeCrop(rect: PhotoCropRect): PhotoCropRect {
  const w = Math.min(1, Math.max(MIN_CROP_FRAC, rect.w));
  const h = Math.min(1, Math.max(MIN_CROP_FRAC, rect.h));
  const x = Math.min(1 - w, Math.max(0, rect.x));
  const y = Math.min(1 - h, Math.max(0, rect.y));
  return { x, y, w, h };
}

export function createPhotoEdit(base?: Partial<PhotoEditState>): PhotoEditState {
  const crop = normalizeCrop(base?.crop ?? DEFAULT_PHOTO_EDIT.crop);
  return {
    effect: base?.effect ?? DEFAULT_PHOTO_EDIT.effect,
    crop,
    texts: (base?.texts ?? []).map((t) => ({ ...t })),
    stickers: (base?.stickers ?? []).map((s) => ({ ...s })),
  };
}

export function resizeCrop(
  start: PhotoCropRect,
  handle: PhotoCropHandle,
  dx: number,
  dy: number,
): PhotoCropRect {
  const min = MIN_CROP_FRAC;
  const right0 = start.x + start.w;
  const bottom0 = start.y + start.h;
  let left = start.x;
  let top = start.y;
  let right = right0;
  let bottom = bottom0;

  if (handle === "tl" || handle === "bl") {
    left = Math.min(right0 - min, Math.max(0, start.x + dx));
  }
  if (handle === "tr" || handle === "br") {
    right = Math.max(start.x + min, Math.min(1, right0 + dx));
  }
  if (handle === "tl" || handle === "tr") {
    top = Math.min(bottom0 - min, Math.max(0, start.y + dy));
  }
  if (handle === "bl" || handle === "br") {
    bottom = Math.max(start.y + min, Math.min(1, bottom0 + dy));
  }

  return normalizeCrop({ x: left, y: top, w: right - left, h: bottom - top });
}

export function cropPreset(preset: PhotoCropPreset, imgW: number, imgH: number): PhotoCropRect {
  if (preset === "full" || imgW < 1 || imgH < 1) {
    return normalizeCrop({ x: 0, y: 0, w: 1, h: 1 });
  }
  const target = preset === "1:1" ? 1 : preset === "4:5" ? 4 / 5 : 16 / 9;
  const imgAspect = imgW / imgH;
  let w: number;
  let h: number;
  if (imgAspect > target) {
    h = 1;
    w = (target * h) / imgAspect;
  } else {
    w = 1;
    h = (imgAspect * w) / target;
  }
  return normalizeCrop({ x: (1 - w) / 2, y: (1 - h) / 2, w, h });
}

export const PHOTO_EFFECT_CSS: Record<PhotoEffect, string> = {
  none: "none",
  warm: "sepia(0.22) saturate(1.35) contrast(1.05)",
  cool: "saturate(0.85) hue-rotate(12deg) brightness(1.05)",
  vintage: "sepia(0.45) contrast(1.1) brightness(0.95)",
  mono: "grayscale(1) contrast(1.08)",
  fade: "contrast(0.92) saturate(0.75) brightness(1.08)",
};

export function imageFitInBox(imgW: number, imgH: number, boxW: number, boxH: number) {
  if (imgW < 1 || imgH < 1 || boxW < 1 || boxH < 1) {
    return { scale: 1, dw: 0, dh: 0, left: 0, top: 0 };
  }
  const scale = Math.min(boxW / imgW, boxH / imgH);
  const dw = imgW * scale;
  const dh = imgH * scale;
  return {
    scale,
    dw,
    dh,
    left: (boxW - dw) / 2,
    top: (boxH - dh) / 2,
  };
}

export function cropPixelsFromEdit(imgW: number, imgH: number, crop: PhotoCropRect) {
  const r = normalizeCrop(crop);
  return {
    sx: r.x * imgW,
    sy: r.y * imgH,
    sw: r.w * imgW,
    sh: r.h * imgH,
  };
}

export function cropRectOnScreen(
  crop: PhotoCropRect,
  fit: ReturnType<typeof imageFitInBox>,
) {
  const r = normalizeCrop(crop);
  return {
    left: fit.left + r.x * fit.dw,
    top: fit.top + r.y * fit.dh,
    width: r.w * fit.dw,
    height: r.h * fit.dh,
  };
}

function loadImageFromSource(source: Blob | File | string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const blobUrl = typeof source === "string" ? null : URL.createObjectURL(source);
    img.onload = () => resolve(img);
    img.onerror = () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
      reject(new Error("Не удалось прочитать фото"));
    };
    img.src = blobUrl ?? (typeof source === "string" ? source : "");
  });
}

function loadStickerSrc(id: string): Promise<HTMLImageElement | null> {
  const meta = stickerImageById(id);
  if (!meta) return Promise.resolve(null);
  return loadImageFromSource(meta.src);
}

export async function exportEditedPhoto(
  source: File | Blob,
  edit: PhotoEditState,
  maxSide = 1920,
): Promise<Blob> {
  const img = await loadImageFromSource(source);
  const srcUrl = img.src;
  const { sx, sy, sw, sh } = cropPixelsFromEdit(img.naturalWidth, img.naturalHeight, edit.crop);

  let outW = sw;
  let outH = sh;
  if (Math.max(outW, outH) > maxSide) {
    const k = maxSide / Math.max(outW, outH);
    outW = Math.round(outW * k);
    outH = Math.round(outH * k);
  }

  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(outW));
  canvas.height = Math.max(1, Math.round(outH));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas недоступен");

  ctx.filter = PHOTO_EFFECT_CSS[edit.effect];
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  ctx.filter = "none";

  for (const t of edit.texts) {
    if (!t.text.trim()) continue;
    const size = Math.max(12, (t.fontSize / 480) * canvas.width);
    ctx.font = `600 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = t.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const tx = t.x * canvas.width;
    const ty = t.y * canvas.height;
    ctx.shadowColor = "rgba(0,0,0,0.45)";
    ctx.shadowBlur = size * 0.12;
    ctx.fillText(t.text.trim(), tx, ty);
    ctx.shadowBlur = 0;
  }

  for (const s of edit.stickers) {
    const sticker = await loadStickerSrc(s.stickerId);
    if (!sticker) continue;
    const base = canvas.width * 0.18 * s.scale;
    const dw = base;
    const dh = (sticker.naturalHeight / sticker.naturalWidth) * dw;
    const dx = s.x * canvas.width - dw / 2;
    const dy = s.y * canvas.height - dh / 2;
    ctx.drawImage(sticker, dx, dy, dw, dh);
  }

  if (srcUrl.startsWith("blob:")) URL.revokeObjectURL(srcUrl);

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Не удалось сохранить фото"));
        else resolve(blob);
      },
      "image/jpeg",
      0.92,
    );
  });
}