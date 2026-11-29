import dynamic from "next/dynamic";
import { RouteLoading } from "@/components/route-loading";
import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";

const DiaryClient = dynamic(
  () => import("./diary-client").then((mod) => mod.DiaryClient),
  { loading: () => <RouteLoading variant="diary" /> },
);

export default async function DiaryPage() {
  await requireCouple();
  return (
    <div className="diary-page">
      <div className="diary-page__content">
        <SectionHeader title="Дневник" subtitle="Лента наших дней." />
        <DiaryClient />
      </div>
    </div>
  );
}
