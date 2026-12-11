import { Preloaded } from "@/components/preloaded";
import RewardsPage from "./page-client";

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  return (
    <Preloaded urls={tab === "event" ? ["/api/rewards/holiday"] : []}>
      <RewardsPage />
    </Preloaded>
  );
}
