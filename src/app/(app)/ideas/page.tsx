import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";
import { IdeasClient } from "./ideas-client";

export default async function IdeasPage() {
  await requireCouple();
  return (
    <div>
      <SectionHeader
        title="Идеи"
        subtitle="Что бы вы хотели в приложении — общий список для пары: добавляйте и удаляйте."
      />
      <IdeasClient />
    </div>
  );
}