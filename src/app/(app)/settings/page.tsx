import { Preloaded } from "@/components/preloaded";
import SettingsPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/user/family"]}>
      <SettingsPage />
    </Preloaded>
  );
}
