import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCoupleApi } from "@/lib/session";
import { saveImage } from "@/lib/storage";

const MAX_IMAGES = 6;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const IDEA_INCLUDE = {
  author: { select: { id: true, displayName: true } },
  images: { orderBy: { createdAt: "asc" as const } },
} as const;

export async function GET() {
  try {
    const authResult = await requireCoupleApi();
    if ("error" in authResult) return authResult.error;

    const items = await prisma.appIdea.findMany({
      where: { coupleId: authResult.couple.id },
      orderBy: { createdAt: "desc" },
      include: IDEA_INCLUDE,
    });

    return NextResponse.json({ items });
  } catch (err) {
    console.error("[api/ideas] GET", err);
    return NextResponse.json({ error: "Не удалось загрузить идеи" }, { status: 500 });
  }
}

const textSchema = z.object({
  title: z.string().min(1).max(160),
  body: z.string().max(2000).optional(),
});

async function collectImageFiles(form: FormData): Promise<{ files: File[]; error?: string }> {
  const raw = [...form.getAll("images"), ...form.getAll("file")];
  const files = raw.filter((f): f is File => f instanceof File && f.size > 0);
  if (files.length > MAX_IMAGES) {
    return { files: [], error: `Не больше ${MAX_IMAGES} фото` };
  }
  for (const file of files) {
    if (!file.type.startsWith("image/")) {
      return { files: [], error: "Только изображения" };
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return { files: [], error: "Каждое фото — до 5 МБ" };
    }
  }
  return { files };
}

export async function POST(req: Request) {
  try {
    const authResult = await requireCoupleApi();
    if ("error" in authResult) return authResult.error;

    const contentType = req.headers.get("content-type") || "";
    let title = "";
    let body: string | null = null;
    let imageFiles: File[] = [];

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      title = String(form.get("title") || "").trim();
      const bodyRaw = String(form.get("body") || "").trim();
      body = bodyRaw || null;
      const collected = await collectImageFiles(form);
      if (collected.error) {
        return NextResponse.json({ error: collected.error }, { status: 400 });
      }
      imageFiles = collected.files;
    } else {
      const parsed = textSchema.safeParse(await req.json().catch(() => null));
      if (!parsed.success) {
        return NextResponse.json({ error: "Проверьте идею" }, { status: 400 });
      }
      title = parsed.data.title.trim();
      body = parsed.data.body?.trim() || null;
    }

    const textParsed = textSchema.safeParse({ title, body: body ?? undefined });
    if (!textParsed.success) {
      return NextResponse.json({ error: "Проверьте идею" }, { status: 400 });
    }

    const imageCreates: { filePath: string }[] = [];
    for (const file of imageFiles) {
      const filePath = await saveImage(file);
      imageCreates.push({ filePath });
    }

    const item = await prisma.appIdea.create({
      data: {
        coupleId: authResult.couple.id,
        authorId: authResult.user.id,
        title: textParsed.data.title.trim(),
        body,
        ...(imageCreates.length > 0 ? { images: { create: imageCreates } } : {}),
      },
      include: IDEA_INCLUDE,
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error("[api/ideas] POST", err);
    return NextResponse.json({ error: "Не удалось сохранить идею" }, { status: 500 });
  }
}