const tabs = [...document.querySelectorAll(".nav-item")];
const panels = [...document.querySelectorAll("[data-panel]")];
const feedback = document.getElementById("feedback");
const headline = document.getElementById("headline");
const subhead = document.getElementById("subhead");
const pageLabel = document.getElementById("page-label");
const sessionIds = { host: null, join: null };
const recentStatuses = new Map();

function applyStatus(event) {
  if (!event || (event.id !== sessionIds.host && event.id !== sessionIds.join)) return;
  const statusId = event.id === sessionIds.host ? "host-status" : "join-status";
  const indicatorId = event.id === sessionIds.host ? "host-indicator" : "join-indicator";
  const status = document.getElementById(statusId);
  const indicator = document.getElementById(indicatorId);
  if (!status || !indicator) return;
  status.textContent = event.message;
  indicator.classList.toggle("pending", event.status === "running");
  indicator.classList.toggle("failed", event.status === "error");
  if (event.status === "error") showFeedback(event.message);
}

function showFeedback(message, isError = true) {
  feedback.textContent = message;
  feedback.classList.toggle("error", isError);
  feedback.classList.remove("hidden");
}

function clearFeedback() {
  feedback.textContent = "";
  feedback.classList.add("hidden");
}

function setTab(tab) {
  const joining = tab === "join";
  tabs.forEach((item) => item.classList.toggle("active", item.dataset.tab === tab));
  panels.forEach((panel) => panel.classList.toggle("hidden", panel.dataset.panel !== tab));
  pageLabel.textContent = joining ? "Join a game" : "Host a game";
  headline.innerHTML = joining ? "Connect to a\n<span>shared game.</span>" : "Share a local<br /><span>game server.</span>";
  subhead.textContent = joining
    ? "Open the host's code and passphrase, then point Minecraft to your local listener."
    : "Create a passphrase-protected code for a TCP service already configured in Cloudflare Access.";
  clearFeedback();
}

tabs.forEach((tab) => tab.addEventListener("click", () => setTab(tab.dataset.tab)));

document.getElementById("host-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFeedback();
  const form = new FormData(event.currentTarget);
  const hostname = String(form.get("hostname") || "").trim();
  const port = Number(form.get("port"));
  const passphrase = String(form.get("passphrase") || "");
  try {
    const sessionId = await window.tunnelShare.startHost({ hostname, port });
    sessionIds.host = sessionId;
    const code = await window.tunnelShare.createShareCode({ hostname, passphrase });
    document.getElementById("share-code").textContent = code;
    document.getElementById("host-result").classList.remove("hidden");
    document.getElementById("host-status").textContent = recentStatuses.get(sessionId)?.message || "Waiting for cloudflared…";
    document.getElementById("host-indicator").classList.add("pending");
    applyStatus(recentStatuses.get(sessionId));
    document.getElementById("host-passphrase").value = "";
    showFeedback("Connection code created. Share the passphrase separately.", false);
  } catch (error) {
    showFeedback(error instanceof Error ? error.message : "Could not start the tunnel.");
  }
});

document.getElementById("join-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  clearFeedback();
  const form = new FormData(event.currentTarget);
  const port = Number(form.get("port"));
  try {
    const sessionId = await window.tunnelShare.startClient({
      code: String(form.get("code") || "").trim(),
      passphrase: String(form.get("passphrase") || ""),
      port,
    });
    sessionIds.join = sessionId;
    document.getElementById("local-port-display").textContent = String(port);
    document.getElementById("join-result").classList.remove("hidden");
    document.getElementById("join-status").textContent = recentStatuses.get(sessionId)?.message || "Waiting for cloudflared…";
    document.getElementById("join-indicator").classList.add("pending");
    applyStatus(recentStatuses.get(sessionId));
    document.getElementById("join-passphrase").value = "";
    showFeedback("Connection code opened. The hostname was passed directly to cloudflared.", false);
  } catch (error) {
    showFeedback(error instanceof Error ? error.message : "Could not open the connection code.");
  }
});

document.getElementById("copy-code").addEventListener("click", async () => {
  try {
    await window.tunnelShare.copyCode(document.getElementById("share-code").textContent);
    showFeedback("Connection code copied.", false);
  } catch {
    showFeedback("Could not copy the connection code.");
  }
});

document.querySelectorAll(".stop-button").forEach((button) => button.addEventListener("click", async () => {
  const kind = button.dataset.stop;
  const id = sessionIds[kind];
  if (!id) return;
  await window.tunnelShare.stop(id);
  sessionIds[kind] = null;
  showFeedback(kind === "host" ? "Host tunnel stopped." : "Client tunnel disconnected.", false);
}));

window.tunnelShare.onStatus((event) => {
  if (!event) return;
  recentStatuses.set(event.id, event);
  applyStatus(event);
});
