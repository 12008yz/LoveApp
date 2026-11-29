import dynamic from "next/dynamic";
import { RouteLoading } from "@/components/route-loading";
import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";

const AlbumClient = dynamic(
  () => import("./album-client").then((mod) => mod.AlbumClient),
  { loading: () => <RouteLoading /> },
);

export default async function AlbumPage() {
  const { user } = await requireCouple();
  return (
    <div>
      <SectionHeader
        title="Альбом"
        subtitle="Совместные кадры — под каждым можно оставить пару слов."
      />
      <AlbumClient meId={user.id} />
    </div>
  );
}
