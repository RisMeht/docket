import { Redirect } from "expo-router";
import { useStore } from "../lib/store";

export default function Index() {
  const { signedIn } = useStore();
  return <Redirect href={signedIn ? "/today" : "/sign-in"} />;
}
