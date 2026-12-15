const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("tunnelShare", Object.freeze({
  createShareCode: (input) => ipcRenderer.invoke("share:create", input),
  startHost: (input) => ipcRenderer.invoke("tunnel:start-host", input),
  startClient: (input) => ipcRenderer.invoke("tunnel:start-client", input),
  stop: (id) => ipcRenderer.invoke("tunnel:stop", id),
  copyCode: (code) => ipcRenderer.invoke("clipboard:write-code", code),
  onStatus: (callback) => {
    if (typeof callback !== "function") return () => undefined;
    const listener = (_event, value) => callback(value);
    ipcRenderer.on("tunnel:status", listener);
    return () => ipcRenderer.removeListener("tunnel:status", listener);
  },
}));
