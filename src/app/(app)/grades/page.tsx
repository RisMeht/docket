import { Preloaded } from "@/components/preloaded";
import { isAiConfigured } from "@/lib/ai-provider";
import GradesPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/user/goals"]}>
      <GradesPage aiOn={isAiConfigured()} />
    </Preloaded>
  );
}
