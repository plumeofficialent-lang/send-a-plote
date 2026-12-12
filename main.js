const { app, BrowserWindow, shell, Menu, ipcMain } = require('electron');
const { autoUpdater } = require('electron-updater');
const path = require('path');

app.setAppUserModelId('com.sendaplote.app');
// Un seul processus, mais autant de fenêtres qu'on veut :
// relancer Send a Plote ouvre simplement une nouvelle fenêtre.
const primary = app.requestSingleInstanceLock();
if (!primary) app.exit(0);

let lastUpdate = null;

function createWindow(accountId) {
  const ref = BrowserWindow.getFocusedWindow() || BrowserWindow.getAllWindows().slice(-1)[0];
  const opts = {
    width: 1320, height: 840, minWidth: 420, minHeight: 600,
    title: 'Send a Plote',
    icon: path.join(__dirname, 'build', 'icon.png'),
    backgroundColor: '#FFFFFF',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: true
    }
  };
  if (ref && !ref.isMaximized()) { const [x, y] = ref.getPosition(); opts.x = x + 36; opts.y = y + 36; }
  const win = new BrowserWindow(opts);
  win.loadFile(path.join(__dirname, 'src', 'index.html'), accountId ? { query: { account: accountId } } : undefined);
  win.once('ready-to-show', () => { win.show(); if (lastUpdate) win.webContents.send('update:ready', lastUpdate); });
  // Liens externes : ouverts dans le navigateur, jamais dans l'appli
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('file://')) e.preventDefault(); });
  return win;
}

/* ---------- Mises à jour via GitHub Releases ---------- */
function setupUpdates() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    lastUpdate = { version: info.version };
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send('update:ready', lastUpdate);
  });
  autoUpdater.on('error', (err) => console.error('Mise à jour :', err && err.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 4 * 60 * 60 * 1000);
}

ipcMain.handle('app:version', () => app.getVersion());
ipcMain.on('update:install', () => autoUpdater.quitAndInstall(false, true));
ipcMain.on('window:new', (_e, accountId) => createWindow(typeof accountId === 'string' ? accountId : undefined));

app.on('second-instance', () => createWindow());
if (primary) app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  if (process.platform === 'win32') {
    // Clic droit sur l'icône de la barre des tâches : « Nouvelle fenêtre »
    app.setUserTasks([{
      program: process.execPath, arguments: '--new-window',
      iconPath: process.execPath, iconIndex: 0,
      title: 'Nouvelle fenêtre', description: 'Ouvrir une autre fenêtre Send a Plote'
    }]);
  }
  createWindow();
  setupUpdates();
});
app.on('window-all-closed', () => app.quit());
