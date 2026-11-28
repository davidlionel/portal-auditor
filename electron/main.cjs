// Desktop shell: starts the Next.js server bundled with the app on a free
// localhost port, then opens it in a window. Scans run in that server process
// exactly as with `npm run dev`; the key never leaves this machine except to
// HubSpot.
const { app, BrowserWindow, shell, utilityProcess, dialog } = require("electron");
const net = require("node:net");
const path = require("node:path");
const fs = require("node:fs");

const PRODUCT_NAME = "Health Check for HubSpot";
// Development: `npm run desktop:dev` points the window at `next dev`.
const DEV_URL = process.env.DESKTOP_DEV_URL;

let server = null;
let mainWindow = null;

function serverDir() {
  // Packaged: electron-builder copies the standalone build to resources/server.
  // Unpackaged (`npm run desktop`): use the build in .next/standalone.
  return app.isPackaged
    ? path.join(process.resourcesPath, "server")
    : path.join(__dirname, "..", ".next", "standalone");
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.unref();
    probe.on("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
  });
}

function waitForServer(port, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const socket = net.connect(port, "127.0.0.1");
      socket.once("connect", () => {
        socket.destroy();
        resolve();
      });
      socket.once("error", () => {
        socket.destroy();
        if (Date.now() > deadline) reject(new Error("The app's server didn't start in time."));
        else setTimeout(attempt, 150);
      });
    };
    attempt();
  });
}

async function startServer() {
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) {
    throw new Error(`No server build at ${entry}. Run \`npm run desktop:build\` first.`);
  }
  const port = await freePort();
  server = utilityProcess.fork(entry, [], {
    cwd: dir,
    serviceName: "Next.js server",
    stdio: "pipe",
    env: {
      ...process.env,
      NODE_ENV: "production",
      PORT: String(port),
      // Loopback only: nothing else on the network can reach the server.
      HOSTNAME: "127.0.0.1",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  server.stdout?.on("data", (d) => process.stdout.write(d));
  server.stderr?.on("data", (d) => process.stderr.write(d));
  server.once("exit", (code) => {
    server = null;
    if (!app.isQuitting) {
      dialog.showErrorBox(PRODUCT_NAME, `The app's server stopped (exit code ${code}). The app will close.`);
      app.quit();
    }
  });
  await waitForServer(port);
  return `http://127.0.0.1:${port}`;
}

function createWindow(url) {
  const origin = new URL(url).origin;
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 900,
    minWidth: 720,
    minHeight: 560,
    title: PRODUCT_NAME,
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());

  // HubSpot record links and docs open in the user's browser, not the app.
  mainWindow.webContents.setWindowOpenHandler(({ url: target }) => {
    if (/^https?:/.test(target)) shell.openExternal(target);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, target) => {
    if (new URL(target).origin !== origin) {
      event.preventDefault();
      if (/^https?:/.test(target)) shell.openExternal(target);
    }
  });

  mainWindow.loadURL(url);
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    try {
      createWindow(DEV_URL || (await startServer()));
    } catch (err) {
      dialog.showErrorBox(PRODUCT_NAME, String(err?.message ?? err));
      app.quit();
    }
  });

  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    app.isQuitting = true;
    server?.kill();
  });
}
