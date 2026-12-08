// Runs on Docket (docketplanner.me and the test site). Lets the Docket web
// app talk to this extension: PING (is it installed, which version), sync
// now, and "Connect Canvas". Also injected into Docket tabs that were
// already open when the extension was installed (background.js), so setup
// carries on without a reload.
(function () {
  "use strict";
  if (window.__docketBridge) return;
  window.__docketBridge = true;
  var VERSION = chrome.runtime.getManifest().version;
  var CAPS = ["sync", "connect"];
  var post = function (msg) { msg.source = "docket-extension"; window.postMessage(msg, location.origin); };

  window.addEventListener("message", function (event) {
    if (event.source !== window || event.origin !== location.origin || !event.data || event.data.source !== "docket-app") return;
    var data = event.data;
    if (data.type === "PING") {
      post({ type: "PONG", id: data.id, version: VERSION, caps: CAPS });
      return;
    }
    if (data.type === "SYNC_NOW") {
      chrome.runtime.sendMessage({ type: "SYNC_NOW" }, function (result) {
        void chrome.runtime.lastError;
        post({ type: "SYNC_RESULT", id: data.id, result: result });
      });
      return;
    }
    if (data.type === "CONNECT_CANVAS") {
      chrome.runtime.sendMessage({ type: "CONNECT_START", id: data.id, host: data.host }, function (res) {
        void chrome.runtime.lastError;
        post({ type: "CONNECT_EVENT", id: data.id, event: res || { stage: "error", reason: "extension", message: "The extension didn't answer." } });
      });
      return;
    }
    if (data.type === "CONNECT_CANCEL") {
      chrome.runtime.sendMessage({ type: "CONNECT_CANCEL", id: data.id }, function () { void chrome.runtime.lastError; });
    }
  });

  // Progress from the Canvas tab, relayed by the background.
  chrome.runtime.onMessage.addListener(function (msg) {
    if (msg && msg.type === "CONNECT_EVENT") post({ type: "CONNECT_EVENT", id: msg.id, event: msg.event });
  });

  post({ type: "READY", version: VERSION, caps: CAPS });
})();
