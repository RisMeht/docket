import { Preloaded } from "@/components/preloaded";
import GradesPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/user/goals"]}>
      <GradesPage />
    </Preloaded>
  );
}
