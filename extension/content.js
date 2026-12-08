// Runs on any *.instructure.com page (see manifest.json). Two jobs:
// 1. Tell the background which Canvas the student is on (for the
//    session-based sync).
// 2. If Docket opened this tab to connect Canvas, show the small Docket
//    consent card. On Allow it makes the "Docket" access key here, on the
//    Canvas page (canvas-token.js), and hands it to the background, which
//    sends it straight to Docket over HTTPS. The key never enters a web
//    page's own scripts: content scripts run in their own isolated world.
(function () {
  "use strict";
  if (window.__docketContent) return;
  window.__docketContent = true;

  var send = function (msg) {
    return new Promise(function (resolve) {
      try {
        chrome.runtime.sendMessage(msg, function (res) { void chrome.runtime.lastError; resolve(res); });
      } catch { resolve(null); }
    });
  };

  send({ type: "CANVAS_DETECTED", baseUrl: location.origin });

  send({ type: "CONNECT_PENDING" }).then(function (pending) {
    if (!pending || !pending.nonce) return;
    start(pending);
  });

  async function start(pending) {
    var card = mountCard();
    var T = globalThis.DocketCanvasToken;
    if (!(await T.canvasSignedIn(fetch))) {
      // On the sign-in page: ask again once Canvas has signed them in and
      // reloads into the dashboard (this script runs on every page).
      card.show("signin");
      send({ type: "CONNECT_STAGE", nonce: pending.nonce, stage: "signin" });
      return;
    }
    card.show("ask");
    card.onAllow = async function () {
      card.show("working");
      send({ type: "CONNECT_STAGE", nonce: pending.nonce, stage: "allowed" });
      var made = await T.createDocketToken({ fetch: fetch, csrf: T.csrfFrom(document.cookie) });
      var res;
      if (made.ok) res = await send({ type: "CONNECT_TOKEN", nonce: pending.nonce, token: made.token, expires: made.expires });
      else if (made.blocked) res = await send({ type: "CONNECT_BLOCKED", nonce: pending.nonce, reason: made.reason });
      else res = { ok: false, message: "Couldn't reach Canvas. Check your connection and try again." };
      if (res && res.ok) card.show("done");
      else card.show("error", (res && res.message) || "Something went wrong. Try again.");
    };
    card.onDecline = function () {
      card.remove();
      send({ type: "CONNECT_DECLINED", nonce: pending.nonce });
    };
  }

  function mountCard() {
    var host = document.createElement("div");
    host.setAttribute("data-docket-consent", "");
    host.style.cssText = "all:initial;position:fixed;z-index:2147483647;top:16px;right:16px;";
    var root = host.attachShadow({ mode: "closed" });
    root.innerHTML =
      '<style>' +
      ':host{all:initial}' +
      '.c{box-sizing:border-box;width:min(360px,calc(100vw - 32px));padding:20px;border-radius:22px;font:400 14px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Inter,system-ui,sans-serif;color:#0c1320;' +
      'background:rgba(255,255,255,.86);-webkit-backdrop-filter:blur(24px) saturate(1.8);backdrop-filter:blur(24px) saturate(1.8);' +
      'box-shadow:inset 0 1px 0 rgba(255,255,255,.9),0 0 0 .5px rgba(12,19,32,.12),0 24px 60px -20px rgba(16,40,80,.45);' +
      'animation:in .42s cubic-bezier(.22,1,.36,1) both}' +
      '@keyframes in{from{opacity:0;transform:translateY(-8px) scale(.97)}to{opacity:1;transform:none}}' +
      '@media (prefers-reduced-motion:reduce){.c{animation:none}}' +
      '.h{display:flex;align-items:center;gap:10px;font-weight:650;font-size:15px;letter-spacing:-.01em}' +
      'h2{margin:14px 0 6px;font-size:18px;font-weight:650;letter-spacing:-.02em;line-height:1.25}' +
      'p{margin:0;color:#485264}' +
      'ul{margin:10px 0 0;padding:0 0 0 18px;color:#485264}li{margin:2px 0}' +
      '.b{display:flex;gap:8px;margin-top:16px}' +
      'button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:0 18px;border-radius:999px;font-weight:600;font-size:14px;transition:transform .16s cubic-bezier(.22,1,.36,1),background-color .16s}' +
      'button:active{transform:scale(.97)}button:focus-visible{outline:2px solid #1b76d0;outline-offset:2px}' +
      '.p{background:#1b76d0;color:#fff;flex:1}.p:hover{background:#1662ac}' +
      '.q{color:#0c1320;background:rgba(12,19,32,.06)}.q:hover{background:rgba(12,19,32,.1)}' +
      '.f{margin-top:12px;font-size:12.5px;color:#667085}' +
      '.s{display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid rgba(27,118,208,.25);border-top-color:#1b76d0;animation:spin .8s linear infinite;vertical-align:-2px;margin-right:8px}' +
      '@keyframes spin{to{transform:rotate(360deg)}}' +
      '.ok{color:#15803d;font-weight:600}.er{color:#c53030;font-weight:600}' +
      '</style>' +
      '<div class="c" role="dialog" aria-modal="false" aria-labelledby="t"><div class="h">' +
      '<svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#1b76d0"/><rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="#fff" stroke-opacity=".14"/><path d="M9.5 16.6L13.8 20.8L22.5 11.4" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>' +
      'Docket</div><div id="body"></div></div>';
    document.documentElement.appendChild(host);
    var body = root.getElementById("body");
    var api = {
      onAllow: null,
      onDecline: null,
      remove: function () { host.remove(); },
      show: function (state, message) {
        if (state === "ask") {
          body.innerHTML = '<h2 id="t">Connect Docket to your Canvas?</h2>' +
            '<p>Docket will make a Canvas access key named &ldquo;Docket&rdquo; for your account, so it can bring in:</p>' +
            '<ul><li>Every assignment and due date</li><li>What&rsquo;s missing and what&rsquo;s done</li><li>Your grades</li></ul>' +
            '<div class="b"><button class="p" id="a">Allow</button><button class="q" id="n">Not now</button></div>' +
            '<p class="f">Docket never sees your Canvas password. You can delete the key any time in Canvas under Account, Settings.</p>';
          root.getElementById("a").addEventListener("click", function () { if (api.onAllow) api.onAllow(); });
          root.getElementById("n").addEventListener("click", function () { if (api.onDecline) api.onDecline(); });
          root.getElementById("a").focus();
        } else if (state === "signin") {
          body.innerHTML = '<h2 id="t">Sign in to Canvas first</h2><p>Once you&rsquo;re in, Docket will ask here to connect.</p>';
        } else if (state === "working") {
          body.innerHTML = '<h2 id="t"><span class="s"></span>Connecting&hellip;</h2><p>Bringing your classes into Docket.</p>';
        } else if (state === "done") {
          body.innerHTML = '<h2 id="t" class="ok">Connected</h2><p>Going back to Docket&hellip;</p>';
        } else {
          body.innerHTML = '<h2 id="t" class="er">Canvas didn&rsquo;t connect</h2><p></p><div class="b"><button class="p" id="r">Try again</button><button class="q" id="n">Close</button></div>';
          body.querySelector("p").textContent = message || "";
          root.getElementById("r").addEventListener("click", function () { if (api.onAllow) api.onAllow(); });
          root.getElementById("n").addEventListener("click", function () { if (api.onDecline) api.onDecline(); });
        }
      },
    };
    return api;
  }
})();
