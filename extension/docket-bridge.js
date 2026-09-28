// Runs on docketplanner.me. Lets the Docket web app ask this extension to
// sync right now (its Sync button, and its periodic auto-sync), since for
// extension-connected accounts the server has no way to reach Canvas.
window.addEventListener("message", (event) => {
  if (event.source !== window || event.data?.source !== "docket-app") return;
  if (event.data.type === "PING") {
    window.postMessage({ source: "docket-extension", type: "PONG", id: event.data.id }, "*");
    return;
  }
  if (event.data.type === "SYNC_NOW") {
    chrome.runtime.sendMessage({ type: "SYNC_NOW" }, (result) => {
      window.postMessage({ source: "docket-extension", type: "SYNC_RESULT", id: event.data.id, result }, "*");
    });
  }
});
