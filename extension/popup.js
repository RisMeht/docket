const statusEl = document.getElementById("status");
const btn = document.getElementById("syncBtn");

function showStatus(html, kind) {
  statusEl.innerHTML = html;
  statusEl.className = "status" + (kind ? " " + kind : "");
  statusEl.style.display = "block";
}

function relativeTime(ts) {
  const seconds = Math.round((Date.now() - ts) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return `${hours}h ago`;
}

chrome.runtime.sendMessage({ type: "GET_STATUS" }, (status) => {
  if (!status) return;
  if (status.lastSyncAt) {
    showStatus(`Last synced ${relativeTime(status.lastSyncAt)}.`, "ok");
  } else if (!status.canvasBaseUrl) {
    showStatus("Open a Canvas page to get started.");
  } else if (status.lastSyncError) {
    showStatus(status.lastSyncError, "err");
  }
});

btn.addEventListener("click", () => {
  btn.disabled = true;
  btn.textContent = "Syncing…";
  chrome.runtime.sendMessage({ type: "SYNC_NOW" }, (result) => {
    btn.disabled = false;
    btn.textContent = "Sync now";
    if (result?.ok) {
      const { coursesFound, assignmentsFound } = result.data ?? {};
      showStatus(`Synced ${coursesFound ?? 0} courses, ${assignmentsFound ?? 0} assignments.`, "ok");
    } else if (result?.needsLogin) {
      showStatus(`Log into <a href="https://docketplanner.me/login" target="_blank">Docket</a> in this browser, then sync again.`, "err");
    } else {
      showStatus(result?.error ?? "Sync failed.", "err");
    }
  });
});
