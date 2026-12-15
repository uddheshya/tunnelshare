const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { app, BrowserWindow, clipboard, ipcMain } = require("electron");
const { createShareCode, MAX_CODE_CHARS } = require("../src/security.cjs");
const { TunnelController } = require("../src/tunnel-controller.cjs");

const UI_PATH = path.join(__dirname, "..", "renderer", "index.html");
const tunnelController = new TunnelController();
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1120,
    height: 780,
    minWidth: 360,
    minHeight: 620,
    backgroundColor: "#0a1020",
    title: "TunnelShare",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  const trustedUrl = pathToFileURL(UI_PATH).href;
  mainWindow.webContents.on("will-navigate", (event, targetUrl) => {
    if (targetUrl !== trustedUrl) event.preventDefault();
  });
  mainWindow.loadFile(UI_PATH);
  mainWindow.on("closed", () => { mainWindow = null; });
}

tunnelController.on("status", (status) => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send("tunnel:status", status);
});

ipcMain.handle("share:create", (_event, input) => {
  if (!input || typeof input !== "object") throw new Error("Enter a hostname and passphrase.");
  return createShareCode(input.hostname, input.passphrase);
});

ipcMain.handle("tunnel:start-host", (_event, input) => tunnelController.startHost(input));
ipcMain.handle("tunnel:start-client", (_event, input) => tunnelController.startClient(input));
ipcMain.handle("tunnel:stop", (_event, id) => tunnelController.stop(id));
ipcMain.handle("clipboard:write-code", (_event, value) => {
  if (typeof value !== "string" || value.length > MAX_CODE_CHARS || !value.startsWith("TS1.")) {
    throw new Error("Only a TunnelShare connection code can be copied.");
  }
  clipboard.writeText(value);
  return true;
});

app.whenReady().then(createWindow);
app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
app.on("before-quit", () => tunnelController.stopAll());
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
