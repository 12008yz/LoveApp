import dynamic from "next/dynamic";
import { RouteLoading } from "@/components/route-loading";
import { SectionHeader } from "@/components/section-header";
import { requireCouple } from "@/lib/session";

const LettersClient = dynamic(
  () => import("./letters-client").then((mod) => mod.LettersClient),
  { loading: () => <RouteLoading /> },
);

export default async function LettersPage() {
  await requireCouple();
  return (
    <div>
      <SectionHeader title="Письма" subtitle="Написать сейчас — открыть позже." />
      <LettersClient />
    </div>
  );
}
