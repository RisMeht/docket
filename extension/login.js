// Docket's "Log in to Canvas" page (opened by background.js when the
// student isn't logged in to Canvas). The button goes to the school's own
// Canvas log-in; after it, content.js on Canvas shows the Allow card. If
// they log in some other way meanwhile, this page carries on by itself.
(function () {
  "use strict";
  var host = new URLSearchParams(location.search).get("host") || "";
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.instructure\.com$/.test(host)) {
    document.getElementById("go").remove();
    document.querySelector(".arrow").remove();
    document.getElementById("school").textContent = "Start again from Docket.";
    return;
  }
  var go = document.getElementById("go");
  go.href = "https://" + host + "/login";
  document.getElementById("school").textContent = host;
  go.focus();

  var check = function () {
    fetch("https://" + host + "/api/v1/users/self", { credentials: "include", headers: { Accept: "application/json" } })
      .then(function (r) { if (r.ok) location.replace("https://" + host + "/"); })
      .catch(function () {});
  };
  var timer = setInterval(check, 3000);
  window.addEventListener("pagehide", function () { clearInterval(timer); });
})();
