// Runs on any *.instructure.com page (see manifest.json). Two jobs:
// 1. Tell the background which Canvas the student is on (for the
//    session-based sync).
// 2. If Docket opened this tab to connect Canvas, show the small Docket
//    consent card (skipped when reconnecting a school already allowed in
//    this browser: background.js marks that pending connect "renew"). On Allow it makes the "Docket" access key here, on the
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
    var T = globalThis.DocketCanvasToken;
    if (!(await T.canvasSignedIn(fetch))) {
      // On the log-in page: a big, simple Docket guide. Once Canvas logs
      // them in it loads a new page, this script runs again and asks there.
      mountLogin();
      send({ type: "CONNECT_STAGE", nonce: pending.nonce, stage: "signin" });
      return;
    }
    var card = mountCard();
    if (!pending.renew) {
      card.show("ask");
      send({ type: "CONNECT_STAGE", nonce: pending.nonce, stage: "ask" });
    }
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
    // Reconnect for a school they already allowed: no question, straight on.
    if (pending.renew) card.onAllow();
  }

  /* "Log in to Canvas": a Docket-blue glass panel beside the log-in form,
   * three tiny steps, and an arrow that nudges toward the form. Only the
   * panel takes clicks, so the form underneath works as normal. */
  function loginTarget() {
    var pw = document.querySelector('input[type="password"]');
    if (pw) return pw.closest("form") || pw;
    return document.querySelector('#login_form, form[action*="/login"], a[href*="/login/saml"], a[href*="/login/openid_connect"], a[href*="/login/google"], a[href*="/login/microsoft"], a[href*="/login/clever"], .ic-Login__body, main');
  }

  function mountLogin() {
    if (document.querySelector("[data-docket-login]")) return;
    var host = document.createElement("div");
    host.setAttribute("data-docket-login", "");
    host.style.cssText = "all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;";
    var root = host.attachShadow({ mode: "closed" });
    var icon = {
      key: '<path d="M14.5 9.5a4.5 4.5 0 1 1-1.3-3.2A4.5 4.5 0 0 1 14.5 9.5Zm-1.2 3.2L20 19.4M17.5 16.9l2-2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
      ask: '<path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
      back: '<path d="M10 6l-6 6 6 6M4.5 12H15a5 5 0 0 1 5 5v1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    };
    var step = function (n, ic, text, on) {
      return '<li' + (on ? ' class="on"' : "") + '><span class="i"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">' + ic + '</svg></span><span class="n">' + n + '</span><span class="tx">' + text + "</span></li>";
    };
    root.innerHTML =
      "<style>" +
      ":host{all:initial}" +
      ".p{position:fixed;box-sizing:border-box;width:min(380px,calc(100vw - 32px));padding:24px 24px 20px;border-radius:30px;pointer-events:auto;" +
      'font:500 16px/1.4 -apple-system,BlinkMacSystemFont,"SF Pro Rounded","Segoe UI",Inter,system-ui,sans-serif;color:#fff;' +
      "background:linear-gradient(160deg,#2275cf,#1659a6);-webkit-backdrop-filter:blur(28px) saturate(1.8);backdrop-filter:blur(28px) saturate(1.8);" +
      "box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px rgba(255,255,255,.16),0 30px 80px -24px rgba(10,50,110,.6),0 0 0 .5px rgba(10,40,90,.3);" +
      "animation:in .5s cubic-bezier(.22,1,.36,1) both}" +
      ".p::before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:radial-gradient(120% 70% at 20% 0%,rgba(255,255,255,.32),transparent 60%)}" +
      "@keyframes in{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}" +
      ".h{position:relative;display:flex;align-items:center;gap:10px;font-weight:650;font-size:15px}" +
      "h2{position:relative;margin:14px 0 4px;font-size:30px;line-height:1.1;font-weight:750;letter-spacing:-.025em}" +
      ".sub{position:relative;margin:0 0 16px;font-size:15px}" +
      "ol{position:relative;list-style:none;margin:0;padding:0;display:grid;gap:10px}" +
      "li{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:18px;background:rgba(255,255,255,.08);font-size:19px;font-weight:700}" +
      "li.on{background:rgba(255,255,255,.12);box-shadow:inset 0 0 0 2px rgba(255,255,255,.7)}" +
      ".i{display:grid;place-items:center;width:40px;height:40px;flex:none;border-radius:14px;background:rgba(255,255,255,.2)}" +
      "li.on .i{background:#fff;color:#1b76d0;animation:glow 2s ease-in-out infinite}" +
      "@keyframes glow{50%{box-shadow:0 0 0 6px rgba(255,255,255,.22)}}" +
      ".n{min-width:12px;font-weight:750}" +
      ".x{all:unset;position:absolute;top:14px;right:14px;cursor:pointer;display:grid;place-items:center;width:32px;height:32px;border-radius:99px;background:rgba(255,255,255,.16);font-size:18px;line-height:1}" +
      ".x:hover{background:rgba(255,255,255,.26)}.x:focus-visible,.pill:focus-visible{outline:2px solid #fff;outline-offset:2px}" +
      ".a{position:fixed;width:64px;height:64px;color:#1b76d0;filter:drop-shadow(0 6px 14px rgba(10,50,110,.35));pointer-events:none;animation:in .5s .15s cubic-bezier(.22,1,.36,1) both}" +
      ".a svg{width:100%;height:100%;animation:nudge 1.4s cubic-bezier(.45,0,.55,1) infinite}" +
      "@keyframes nudge{50%{transform:translateX(10px)}}" +
      ".pill{all:unset;position:fixed;right:16px;bottom:16px;pointer-events:auto;cursor:pointer;padding:12px 18px;border-radius:99px;color:#fff;font:600 15px/1 -apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;background:linear-gradient(160deg,#3692ec,#1662b6);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),0 16px 40px -14px rgba(10,50,110,.6)}" +
      "@media (prefers-reduced-motion:reduce){.p,.a{animation:none}.a svg,li.on .i{animation:none}}" +
      "</style>" +
      '<div class="p" role="dialog" aria-labelledby="t" aria-describedby="s">' +
      '<button class="x" id="x" aria-label="Hide this">&times;</button>' +
      '<div class="h"><svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="#fff"/><path d="M9.5 16.6L13.8 20.8L22.5 11.4" stroke="#1b76d0" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>Docket</div>' +
      '<h2 id="t">Log in to Canvas</h2><p class="sub" id="s">Docket is waiting for you.</p>' +
      '<ol aria-label="What happens">' + step(1, icon.key, "Log in like normal", true) + step(2, icon.ask, "We&rsquo;ll ask to connect") + step(3, icon.back, "You&rsquo;ll come right back") + "</ol>" +
      '</div><div class="a" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M8 32h40M34 16l16 16-16 16" fill="none" stroke="currentColor" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 32h40M34 16l16 16-16 16" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>';
    document.documentElement.appendChild(host);
    var panel = root.querySelector(".p");
    var arrow = root.querySelector(".a");

    var place = function () {
      if (!panel.isConnected) return;
      var vw = window.innerWidth, vh = window.innerHeight, gap = 76;
      var t = loginTarget();
      var r = t && t.getBoundingClientRect();
      if (r && (r.width < 2 || r.bottom < 0 || r.top > vh)) r = null;
      // Beside the form if a panel at least 300px wide fits there.
      var room = r ? Math.max(r.left, vw - r.right) - gap - 16 : 0;
      panel.style.width = room >= 300 ? Math.min(380, room) + "px" : "";
      var w = panel.offsetWidth, h = panel.offsetHeight;
      var clampY = function (y) { return Math.max(16, Math.min(vh - h - 16, y)); };
      var rot = 0, ax, ay, px, py, show = !!r;
      var cy = r ? r.top + Math.min(r.height, vh) / 2 : vh / 2;
      if (r && r.left >= w + gap + 16) {
        // Room on the left: panel left of the form, arrow pointing right.
        px = r.left - w - gap; py = clampY(cy - h / 2);
        ax = r.left - gap + 10; ay = py + h / 2 - 32;
      } else if (r && vw - r.right >= w + gap + 16) {
        px = r.right + gap; py = clampY(cy - h / 2);
        ax = r.right + 10; ay = py + h / 2 - 32; rot = 180;
      } else {
        // Narrow window: panel along the bottom, arrow pointing up.
        px = (vw - w) / 2; py = vh - h - 16;
        ax = vw / 2 - 32; ay = py - 72; rot = -90;
        show = !!r && r.bottom <= py - 80;
      }
      panel.style.left = Math.round(px) + "px";
      panel.style.top = Math.round(py) + "px";
      arrow.style.display = show ? "" : "none";
      arrow.style.left = Math.round(ax) + "px";
      arrow.style.top = Math.round(ay) + "px";
      arrow.style.transform = "rotate(" + rot + "deg)";
    };
    place();
    var raf = 0;
    var later = function () { cancelAnimationFrame(raf); raf = requestAnimationFrame(place); };
    window.addEventListener("resize", later);
    window.addEventListener("scroll", later, true);
    // The form can load in late (some schools draw it with JavaScript).
    var mo = new MutationObserver(later);
    mo.observe(document.body || document.documentElement, { childList: true, subtree: true });
    setTimeout(function () { mo.disconnect(); }, 8000);

    root.getElementById("x").addEventListener("click", function () {
      panel.remove();
      arrow.remove();
      var pill = document.createElement("button");
      pill.className = "pill";
      pill.textContent = "Docket is waiting for you to log in";
      pill.addEventListener("click", function () { host.remove(); mountLogin(); });
      root.appendChild(pill);
    });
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
