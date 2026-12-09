// Shared by content.js (loaded first in the same content-script world) and
// by Docket's tests. Makes the Canvas access key Docket needs, the same way
// Canvas's own Account > Settings page does: a POST to
// /api/v1/users/self/tokens with the student's session cookie and the
// page's CSRF token. Schools can cap how long a key lasts (Nueva allows 30
// days), so it tries a long expiry first and shorter ones after.
(function (root) {
  "use strict";
  var TOKEN_RE = /^\d+~[A-Za-z0-9]{40,}$/;
  var DAYS = [120, 29, 6];

  function csrfFrom(cookie) {
    var m = String(cookie || "").match(/(?:^|; )_csrf_token=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  function ymd(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  async function canvasSignedIn(f) {
    try {
      var r = await f("/api/v1/users/self", { credentials: "same-origin", headers: { Accept: "application/json" } });
      return !!(r && r.ok);
    } catch {
      return false;
    }
  }

  /** { ok: true, token, expires } | { ok: false, blocked, reason } */
  async function createDocketToken(opts) {
    var f = opts.fetch;
    var now = opts.now || Date.now();
    var last = "";
    for (var i = 0; i < DAYS.length; i++) {
      var at = new Date(now + DAYS[i] * 864e5);
      at.setHours(23, 0, 0, 0);
      var r = null;
      try {
        r = await f("/api/v1/users/self/tokens", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json", Accept: "application/json", "X-CSRF-Token": opts.csrf || "" },
          body: JSON.stringify({ token: { purpose: "Docket", expires_at: at.toISOString() } }),
        });
      } catch {
        r = null;
      }
      if (r && r.ok) {
        var j = {};
        try { j = await r.json(); } catch { j = {}; }
        var tok = [j && j.token, j && j.visible_token].filter(function (v) { return typeof v === "string" && TOKEN_RE.test(v); })[0];
        if (tok) return { ok: true, token: tok, expires: ymd(at) };
        last = "no-token";
        continue;
      }
      last = r ? String(r.status) : "network";
      // 401/403: this school doesn't let students make keys.
      if (r && (r.status === 401 || r.status === 403)) return { ok: false, blocked: true, reason: last };
    }
    return { ok: false, blocked: last !== "network", reason: last };
  }

  root.DocketCanvasToken = { createDocketToken: createDocketToken, csrfFrom: csrfFrom, canvasSignedIn: canvasSignedIn, TOKEN_RE: TOKEN_RE };
})(globalThis);
