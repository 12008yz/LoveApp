import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireCoupleApi } from "@/lib/session";

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const authResult = await requireCoupleApi();
    if ("error" in authResult) return authResult.error;
    const { id } = await params;

    const item = await prisma.appIdea.findFirst({
      where: { id, coupleId: authResult.couple.id },
    });
    if (!item) return NextResponse.json({ error: "Не найдено" }, { status: 404 });

    // deleteMany keeps demo in-memory store in sync; SQLite cascades anyway.
    await prisma.appIdeaImage.deleteMany({ where: { ideaId: id } });
    await prisma.appIdea.delete({ where: { id: item.id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[api/ideas] DELETE", err);
    return NextResponse.json({ error: "Не удалось удалить" }, { status: 500 });
  }
}