import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";
import { PurchasesClient } from "./purchases-client";

export default async function PurchasesPage() {
  await requireCouple();
  return (
    <div>
      <SectionHeader title="Покупки" subtitle="Общий список для магазина и быта — видят оба." />
      <PurchasesClient />
    </div>
  );
}