import { stickerImageById } from "@/lib/stickers";

export type PhotoEffect = "none" | "warm" | "cool" | "vintage" | "mono" | "fade";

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
  aspect: "1:1" | "4:5" | "16:9" | "original";
  zoom: number;
  panX: number;
  panY: number;
  texts: PhotoTextOverlay[];
  stickers: PhotoStickerOverlay[];
};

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
  aspect: "4:5",
  zoom: 1,
  panX: 0.5,
  panY: 0.5,
  texts: [],
  stickers: [],
};

export function createPhotoEdit(base?: Partial<PhotoEditState>): PhotoEditState {
  return {
    effect: base?.effect ?? DEFAULT_PHOTO_EDIT.effect,
    aspect: base?.aspect ?? DEFAULT_PHOTO_EDIT.aspect,
    zoom: base?.zoom ?? DEFAULT_PHOTO_EDIT.zoom,
    panX: base?.panX ?? DEFAULT_PHOTO_EDIT.panX,
    panY: base?.panY ?? DEFAULT_PHOTO_EDIT.panY,
    texts: (base?.texts ?? []).map((t) => ({ ...t })),
    stickers: (base?.stickers ?? []).map((s) => ({ ...s })),
  };
}

export const PHOTO_EFFECT_CSS: Record<PhotoEffect, string> = {
  none: "none",
  warm: "sepia(0.22) saturate(1.35) contrast(1.05)",
  cool: "saturate(0.85) hue-rotate(12deg) brightness(1.05)",
  vintage: "sepia(0.45) contrast(1.1) brightness(0.95)",
  mono: "grayscale(1) contrast(1.08)",
  fade: "contrast(0.92) saturate(0.75) brightness(1.08)",
};

/** Map crop math to absolute px inside the on-screen crop viewport (WYSIWYG). */
export function cropPreviewLayout(
  imgW: number,
  imgH: number,
  state: Pick<PhotoEditState, "aspect" | "zoom" | "panX" | "panY">,
  viewportW: number,
  viewportH: number,
) {
  const crop = computeCropRect(imgW, imgH, state);
  const scaleX = crop.sw > 0 ? viewportW / crop.sw : 1;
  const scaleY = crop.sh > 0 && viewportH > 1 ? viewportH / crop.sh : scaleX;
  const scale = Math.max(scaleX, scaleY);
  return {
    crop,
    scale,
    imgWidth: imgW * scale,
    imgHeight: imgH * scale,
    left: -crop.sx * scale,
    top: -crop.sy * scale,
    viewportW,
    viewportH,
  };
}

export function computeCropRect(
  imgW: number,
  imgH: number,
  state: Pick<PhotoEditState, "aspect" | "zoom" | "panX" | "panY">,
): { sx: number; sy: number; sw: number; sh: number } {
  const zoom = Math.min(3, Math.max(1, state.zoom));
  const target =
    state.aspect === "1:1"
      ? 1
      : state.aspect === "4:5"
        ? 4 / 5
        : state.aspect === "16:9"
          ? 16 / 9
          : imgW / imgH;
  const imgAspect = imgW / imgH;

  let sw: number;
  let sh: number;
  if (imgAspect > target) {
    sh = imgH / zoom;
    sw = sh * target;
  } else {
    sw = imgW / zoom;
    sh = sw / target;
  }
  sw = Math.min(sw, imgW);
  sh = Math.min(sh, imgH);

  const maxSx = Math.max(0, imgW - sw);
  const maxSy = Math.max(0, imgH - sh);
  const panX = Math.min(1, Math.max(0, state.panX));
  const panY = Math.min(1, Math.max(0, state.panY));
  return {
    sx: maxSx * panX,
    sy: maxSy * panY,
    sw,
    sh,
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
  const { sx, sy, sw, sh } = computeCropRect(img.naturalWidth, img.naturalHeight, edit);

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