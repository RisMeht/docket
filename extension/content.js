// Runs on any *.instructure.com page (see manifest.json's content_scripts
// match). Its only job is telling the background service worker which
// Canvas instance the student is on — the actual Canvas API calls happen
// in background.js, not here, because a background service worker with
// host_permissions can fetch cross-origin (to both Canvas and Docket)
// without being bound by this page's own CORS policy, which a
// content-script-initiated fetch would be.
chrome.runtime.sendMessage({ type: "CANVAS_DETECTED", baseUrl: location.origin });
