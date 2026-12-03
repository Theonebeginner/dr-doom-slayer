const electronApi = require('electron');
if (typeof electronApi === 'string' || !electronApi.app) {
  const { spawn } = require('node:child_process');
  const cleanEnv = { ...process.env };
  delete cleanEnv.ELECTRON_RUN_AS_NODE;
  const child = spawn(
    typeof electronApi === 'string' ? electronApi : process.execPath,
    process.argv.slice(1),
    { env: cleanEnv, stdio: 'inherit' }
  );
  child.on('exit', (code) => process.exit(code ?? 0));
} else {
const { app, BrowserWindow, Menu, session } = electronApi;
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

app.commandLine.appendSwitch('ignore-gpu-blocklist');
app.commandLine.appendSwitch('enable-webgl');

const DIST_DIR = path.resolve(__dirname, '..', 'dist');
const ICON_PATH = path.resolve(__dirname, '..', 'build', 'icon.png');
const IS_SMOKE = process.argv.includes('--headless-smoke');

if (IS_SMOKE) {
  app.commandLine.appendSwitch('headless', 'new');
  app.commandLine.appendSwitch('enable-unsafe-swiftshader');
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.task': 'application/octet-stream',
  '.hdr': 'application/octet-stream',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function startDistServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer(async (req, res) => {
      try {
        const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        const rel = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
        let target = path.resolve(DIST_DIR, rel);
        if (target !== DIST_DIR && !target.startsWith(DIST_DIR + path.sep)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        let exists = fs.existsSync(target) && !fs.statSync(target).isDirectory();
        if (!exists) {
          if (path.extname(rel)) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end(`Not Found: ${urlPath}`);
            return;
          }
          target = path.join(DIST_DIR, 'index.html');
          exists = fs.existsSync(target);
        }
        if (!exists) {
          res.writeHead(404);
          res.end('Not Found');
          return;
        }
        const data = await fs.promises.readFile(target);
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
        res.end(data);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port });
    });
  });
}

let serverRef = null;
let mainWindow = null;

async function createWindow() {
  Menu.setApplicationMenu(null);

  const ALLOWED_PERMISSIONS = new Set(['media', 'mediaKeySystem', 'fullscreen', 'pointerLock']);
  if (session.defaultSession) {
    session.defaultSession.setPermissionCheckHandler((_wc, permission) =>
      ALLOWED_PERMISSIONS.has(permission)
    );
    session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
      callback(ALLOWED_PERMISSIONS.has(permission));
    });
    session.defaultSession.setDevicePermissionHandler(() => true);
  }

  const { server, port } = await startDistServer();
  serverRef = server;

  mainWindow = new BrowserWindow({
    title: 'Dr. Doom Slayer',
    width: 1366,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#040d08',
    autoHideMenuBar: true,
    show: !IS_SMOKE,
    icon: fs.existsSync(ICON_PATH) ? ICON_PATH : undefined,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  mainWindow.once('ready-to-show', () => {
    if (!IS_SMOKE) mainWindow.show();
  });

  if (IS_SMOKE) {
    mainWindow.webContents.once('did-finish-load', async () => {
      try {
        let title = '';
        let hasBtn = false;
        for (let i = 0; i < 40; i++) {
          title = await mainWindow.webContents.executeJavaScript('document.title');
          hasBtn = await mainWindow.webContents.executeJavaScript(
            'Boolean(document.querySelector("[data-start]"))'
          );
          if (hasBtn) break;
          await new Promise((r) => setTimeout(r, 150));
        }
        console.log(JSON.stringify({ smokeOk: true, title, hasBtn }));
        setTimeout(() => app.exit(title.includes('Dr. Doom Slayer') && hasBtn ? 0 : 1), 300);
      } catch (err) {
        console.error(err);
        app.exit(1);
      }
    });
  }

  await mainWindow.loadURL(`http://127.0.0.1:${port}/`);
}

app.whenReady().then(createWindow).catch((err) => {
  console.error(err);
  app.exit(1);
});

app.on('window-all-closed', () => {
  if (serverRef) {
    serverRef.close();
    serverRef = null;
  }
  app.quit();
});
}
