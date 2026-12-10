import { Preloaded } from "@/components/preloaded";
import NotesPage from "./page-client";

export default function Page() {
  return (
    <Preloaded urls={["/api/notes"]}>
      <NotesPage />
    </Preloaded>
  );
}
