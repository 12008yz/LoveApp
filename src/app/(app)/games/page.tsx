import dynamic from "next/dynamic";
import { RouteLoading } from "@/components/route-loading";
import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";

const GamesClient = dynamic(
  () => import("./games-client").then((mod) => mod.GamesClient),
  { loading: () => <RouteLoading /> },
);

export default async function GamesPage() {
  await requireCouple();
  return (
    <div>
      <SectionHeader
        title="Игры"
        subtitle="Выберите игру для двоих — джойстик в вашей комнате."
      />
      <GamesClient />
    </div>
  );
}
