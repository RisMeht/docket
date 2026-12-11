import { Preloaded } from "@/components/preloaded";
import MorePage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/shared", "/api/broadcasts", "/api/notes"]}>
      <MorePage />
    </Preloaded>
  );
}
