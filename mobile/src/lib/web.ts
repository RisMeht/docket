import * as WebBrowser from "expo-web-browser";
import { DOCKET_URL } from "./api";

/** Opens a page of docketplanner.me in Apple's in-app browser sheet. */
export function openWeb(path: string) {
  return WebBrowser.openBrowserAsync(`${DOCKET_URL}${path}`, { presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
}
