import { Preloaded } from "@/components/preloaded";
import InboxPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/canvas/changes"]}>
      <InboxPage />
    </Preloaded>
  );
}
