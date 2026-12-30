const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const URL = 'https://yakovdi.github.io/Shefazol/printer.html';
const file = path.join(app.getPath('userData'), 'settings.json');
let settings = { printer: '', width: 80, autostart: false };
try { settings = { ...settings, ...JSON.parse(fs.readFileSync(file, 'utf8')) }; } catch (e) {}
const save = () => { try { fs.writeFileSync(file, JSON.stringify(settings)); } catch (e) {} };

if (!app.requestSingleInstanceLock()) app.quit();
let win;
function load() { win.loadURL(URL); }
function create() {
  win = new BrowserWindow({
    width: 540, height: 800, title: 'שפע זול – תחנת הדפסה', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, backgroundThrottling: false }
  });
  win.setMenuBarVisibility(false);
  win.webContents.on('did-fail-load', () => setTimeout(load, 5000)); // no internet: retry
  load();
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());

ipcMain.handle('printers', async () => (await win.webContents.getPrintersAsync()).map(p => ({ name: p.name, isDefault: p.isDefault })));
ipcMain.handle('get', () => settings);
ipcMain.handle('set', (e, s) => {
  settings = { ...settings, printer: s.printer || '', width: Number(s.width) || 80, autostart: !!s.autostart };
  save();
  try { app.setLoginItemSettings({ openAtLogin: settings.autostart }); } catch (e) {}
  return true;
});
ipcMain.handle('print', (e, heightMm) => new Promise(resolve => {
  if (!settings.printer) return resolve({ ok: false, err: 'no printer selected' });
  const base = { silent: true, printBackground: true, deviceName: settings.printer, margins: { marginType: 'none' } };
  const pageSize = { width: (settings.width || 80) * 1000, height: Math.max(Math.round((heightMm || 100) * 1000), 40000) };
  win.webContents.print({ ...base, pageSize }, (ok, err) => {
    if (ok) return resolve({ ok: true });
    win.webContents.print(base, (ok2, err2) => resolve({ ok: ok2, err: err2 || err })); // fallback: driver default paper
  });
}));
