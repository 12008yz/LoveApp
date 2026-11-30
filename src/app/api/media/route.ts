import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { ALBUM_MAX_PHOTOS } from "@/lib/album-media";
import { prisma } from "@/lib/prisma";
import { requireCoupleApi } from "@/lib/session";
import { saveImage } from "@/lib/storage";

const AUTHOR_SELECT = { id: true, displayName: true, avatarPath: true } as const;

const COMMENT_INCLUDE = {
  orderBy: { createdAt: "asc" as const },
  take: 50,
  include: {
    author: { select: AUTHOR_SELECT },
  },
};

function withCommentCount<T extends { comments: unknown[] }>(item: T) {
  return {
    ...item,
    commentCount: item.comments.length,
  };
}

export async function GET() {
  const authResult = await requireCoupleApi();
  if ("error" in authResult) return authResult.error;

  const items = await prisma.mediaItem.findMany({
    where: { coupleId: authResult.couple.id },
    orderBy: [{ createdAt: "desc" }, { groupIndex: "asc" }],
    include: {
      author: { select: AUTHOR_SELECT },
      place: true,
      comments: COMMENT_INCLUDE,
    },
  });

  return NextResponse.json({ items: items.map(withCommentCount) });
}

export async function POST(req: Request) {
  const authResult = await requireCoupleApi();
  if ("error" in authResult) return authResult.error;

  const form = await req.formData();
  const rawFiles = form.getAll("files");
  const legacy = form.get("file");
  const files =
    rawFiles.filter((f): f is File => f instanceof File && f.size > 0).length > 0
      ? rawFiles.filter((f): f is File => f instanceof File && f.size > 0)
      : legacy instanceof File && legacy.size > 0
        ? [legacy]
        : [];
  const caption = String(form.get("caption") || "").trim().slice(0, 300);
  const placeId = String(form.get("placeId") || "") || null;

  if (!files.length) {
    return NextResponse.json({ error: "Нужен хотя бы один файл" }, { status: 400 });
  }
  if (files.length > ALBUM_MAX_PHOTOS) {
    return NextResponse.json(
      { error: `Максимум ${ALBUM_MAX_PHOTOS} фото за раз` },
      { status: 400 },
    );
  }
  for (const file of files) {
    const type = (file.type || "").toLowerCase();
    const name = file.name.toLowerCase();
    const looksImage =
      type.startsWith("image/") || /\.(jpe?g|png|webp|gif)$/.test(name);
    if (!looksImage) {
      return NextResponse.json({ error: "Только изображения" }, { status: 400 });
    }
    if (file.size > 5 * 1024 * 1024) {
      return NextResponse.json({ error: "Максимум 5 МБ на фото" }, { status: 400 });
    }
  }
  if (!caption) {
    return NextResponse.json({ error: "Добавьте подпись к фото" }, { status: 400 });
  }

  if (placeId) {
    const place = await prisma.place.findFirst({
      where: { id: placeId, coupleId: authResult.couple.id },
    });
    if (!place) {
      return NextResponse.json({ error: "Место не найдено" }, { status: 400 });
    }
  }

  const groupId = files.length > 1 ? nanoid() : null;

  const created = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    const filePath = await saveImage(file);
    const item = await prisma.mediaItem.create({
      data: {
        coupleId: authResult.couple.id,
        authorId: authResult.user.id,
        caption,
        filePath,
        placeId,
        groupId,
        groupIndex: groupId ? i : null,
      },
      include: {
        author: { select: AUTHOR_SELECT },
        place: true,
        comments: COMMENT_INCLUDE,
      },
    });
    created.push(withCommentCount(item));
  }

  if (created.length === 1) {
    return NextResponse.json({ item: created[0], items: created }, { status: 201 });
  }
  return NextResponse.json({ items: created }, { status: 201 });
}
