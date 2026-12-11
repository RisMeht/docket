// Runs on Docket (docketplanner.me and the test site). Lets the Docket web
// app talk to this extension: PING (is it installed, which version), sync
// now, and "Connect Canvas". Also injected into Docket tabs that were
// already open when the extension was installed or updated (background.js),
// so setup carries on without a reload.
//
// After an update or reload, the copy that was running in an open tab is
// cut off from the extension ("Extension context invalidated"). That copy
// notices, steps aside and stays quiet, and the freshly injected copy takes
// over, so the page never talks to a dead bridge.
(function () {
  "use strict";
  var prev = window.__docketBridge;
  if (prev && typeof prev.teardown === "function") {
    try { prev.teardown(); } catch (e) { /* already gone */ }
  }

  var alive = function () {
    try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  };
  var VERSION = chrome.runtime.getManifest().version;
  var CAPS = ["sync", "connect", "renew"];
  var post = function (msg) { msg.source = "docket-extension"; window.postMessage(msg, location.origin); };

  // Sends to the background. false if this copy is cut off (the caller
  // then says nothing; a fresh copy answers instead).
  var toBackground = function (msg, onReply) {
    if (!alive()) { teardown(); return false; }
    try {
      chrome.runtime.sendMessage(msg, function (res) {
        var err = null;
        try { err = chrome.runtime.lastError; } catch (e) { err = e; }
        if (onReply) onReply(err ? null : res);
      });
      return true;
    } catch (e) {
      teardown();
      return false;
    }
  };

  var onWindowMessage = function (event) {
    if (event.source !== window || event.origin !== location.origin || !event.data || event.data.source !== "docket-app") return;
    if (!alive()) { teardown(); return; }
    var data = event.data;
    if (data.type === "PING") {
      post({ type: "PONG", id: data.id, version: VERSION, caps: CAPS });
      return;
    }
    if (data.type === "SYNC_NOW") {
      toBackground({ type: "SYNC_NOW" }, function (result) {
        post({ type: "SYNC_RESULT", id: data.id, result: result || { ok: false, error: "The extension didn't answer. Reload this page and try again." } });
      });
      return;
    }
    if (data.type === "CONNECT_CANVAS") {
      toBackground({ type: "CONNECT_START", id: data.id, host: data.host, renew: data.renew === true }, function (res) {
        post({ type: "CONNECT_EVENT", id: data.id, event: res || { stage: "error", reason: "extension", message: "The extension didn't answer. Reload this page and try again." } });
      });
      return;
    }
    if (data.type === "CONNECT_CANCEL") {
      toBackground({ type: "CONNECT_CANCEL", id: data.id }, null);
    }
  };

  // Progress from the Canvas tab, relayed by the background.
  var onRuntimeMessage = function (msg) {
    if (msg && msg.type === "CONNECT_EVENT") post({ type: "CONNECT_EVENT", id: msg.id, event: msg.event });
  };

  function teardown() {
    window.removeEventListener("message", onWindowMessage);
    try { chrome.runtime.onMessage.removeListener(onRuntimeMessage); } catch (e) { /* cut off */ }
    if (window.__docketBridge === me) window.__docketBridge = null;
  }
  var me = { version: VERSION, teardown: teardown };
  window.__docketBridge = me;

  window.addEventListener("message", onWindowMessage);
  chrome.runtime.onMessage.addListener(onRuntimeMessage);
  post({ type: "READY", version: VERSION, caps: CAPS });
})();
