import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";
import { IdeasClient } from "./ideas-client";

export default async function IdeasPage() {
  await requireCouple();
  return (
    <div>
      <SectionHeader
        title="Идеи"
        subtitle="Идеи для LoveApp — текст и скриншоты/макеты, видите оба."
      />
      <IdeasClient />
    </div>
  );
}