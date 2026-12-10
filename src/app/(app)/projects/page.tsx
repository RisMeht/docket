import { Preloaded } from "@/components/preloaded";
import ProjectsPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/shared"]}>
      <ProjectsPage />
    </Preloaded>
  );
}
