import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireCoupleApi } from "@/lib/session";

export async function GET() {
  const authResult = await requireCoupleApi();
  if ("error" in authResult) return authResult.error;

  const items = await prisma.appIdea.findMany({
    where: { coupleId: authResult.couple.id },
    orderBy: { createdAt: "desc" },
    include: { author: { select: { id: true, displayName: true } } },
  });

  return NextResponse.json({ items });
}

const schema = z.object({
  title: z.string().min(1).max(160),
  body: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const authResult = await requireCoupleApi();
  if ("error" in authResult) return authResult.error;

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Проверьте идею" }, { status: 400 });
  }

  const body = parsed.data.body?.trim() || null;
  const item = await prisma.appIdea.create({
    data: {
      coupleId: authResult.couple.id,
      authorId: authResult.user.id,
      title: parsed.data.title.trim(),
      body,
    },
    include: { author: { select: { id: true, displayName: true } } },
  });

  return NextResponse.json({ item }, { status: 201 });
}