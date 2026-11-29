import { requireCouple } from "@/lib/session";
import { PushPrompt } from "@/components/push-prompt";
import { HomeHub } from "@/components/home-hub";
import { HomeScene } from "@/components/home-scene";

export default async function HomePage() {
  await requireCouple();

  return (
    <div className="home-page">
      <PushPrompt variant="home" />
      <HomeHub />
      <HomeScene />
    </div>
  );
}