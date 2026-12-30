const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const net = require('net');
const URL = 'https://yakovdi.github.io/Shefazol/printer.html';
const file = path.join(app.getPath('userData'), 'settings.json');
let settings = { printer: '', width: 80, autostart: false, mode: 'driver', ip: '' };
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
  settings = { ...settings, printer: s.printer || '', width: Number(s.width) || 80, autostart: !!s.autostart, mode: s.mode === 'ip' ? 'ip' : 'driver', ip: String(s.ip || '').trim() };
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

/* ===== Network printing (ESC/POS over TCP 9100, receipt drawn as a bitmap so Hebrew is always correct) ===== */
const escH = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function receiptHtml(j, dots) {
  const k = dots / 504, px = n => Math.round(n * k);
  return `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>
  *{box-sizing:border-box}
  body{margin:0;background:#fff;color:#000;font-family:Arial,"Segoe UI","Arial Hebrew",sans-serif;width:${dots}px;padding:${px(8)}px}
  .b{font-size:${px(34)}px;font-weight:800;line-height:1.25;margin-bottom:${px(6)}px}
  .it{white-space:pre-wrap;font-size:${px(28)}px;font-weight:600;line-height:1.35;border-top:3px solid #000;border-bottom:3px solid #000;padding:${px(8)}px 0;margin:${px(10)}px 0}
  p{margin:${px(4)}px 0;font-size:${px(24)}px}
  </style></head><body>
  <div class="b">● קוד לקוח: ${escH(j.customerCode || '—')}</div>
  <div class="b">● ${escH(j.name)}</div>
  <p><b>הזמנה #${escH(j.number)}</b> · ${escH(j.dt)}</p>
  <div class="it">${escH(j.items)}</div>
  <p>טלפון: ${escH(j.phone)}</p><p>כתובת: ${escH(j.addr)}</p>${j.notes ? `<p>הערות למשלוח: ${escH(j.notes)}</p>` : ''}
  </body></html>`;
}
async function rasterize(job, dots) {
  const w = new BrowserWindow({ show: false, frame: false, width: dots, height: 600, useContentSize: true, webPreferences: { offscreen: true, backgroundThrottling: false } });
  try {
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(receiptHtml(job, dots)));
    const h = Math.max(50, await w.webContents.executeJavaScript('document.documentElement.scrollHeight'));
    w.setContentSize(dots, h);
    await new Promise(r => setTimeout(r, 300));
    let img = await w.webContents.capturePage({ x: 0, y: 0, width: dots, height: h });
    if (img.getSize().width !== dots) img = img.resize({ width: dots, quality: 'best' });
    const { width, height } = img.getSize();
    const bmp = img.toBitmap(); // BGRA
    const wb = Math.ceil(width / 8), data = Buffer.alloc(wb * height);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const lum = 0.114 * bmp[i] + 0.587 * bmp[i + 1] + 0.299 * bmp[i + 2];
      if (bmp[i + 3] > 0 && lum < 150) data[y * wb + (x >> 3)] |= 0x80 >> (x & 7);
    }
    return { width, height, wb, data };
  } finally { w.destroy(); }
}
function escposBuffer(r) {
  const parts = [Buffer.from([0x1b, 0x40])];               // init
  const BAND = 128;
  for (let y = 0; y < r.height; y += BAND) {
    const hh = Math.min(BAND, r.height - y);
    parts.push(Buffer.from([0x1d, 0x76, 0x30, 0x00, r.wb & 255, r.wb >> 8, hh & 255, hh >> 8])); // GS v 0 raster
    parts.push(r.data.subarray(y * r.wb, (y + hh) * r.wb));
  }
  parts.push(Buffer.from([0x1b, 0x64, 0x04, 0x1d, 0x56, 0x42, 0x00])); // feed 4 lines + cut
  return Buffer.concat(parts);
}
function sendTcp(ip, port, buf) {
  return new Promise((resolve, reject) => {
    const s = new net.Socket();
    s.setTimeout(6000);
    s.once('timeout', () => { s.destroy(); reject(new Error('אין תקשורת עם המדפסת בכתובת ' + ip)); });
    s.once('error', reject);
    s.connect(port, ip, () => s.write(buf, () => setTimeout(() => { s.end(); resolve(); }, 400)));
  });
}
ipcMain.handle('printIP', async (e, job) => {
  try {
    if (!settings.ip) return { ok: false, err: 'לא הוגדרה כתובת IP' };
    const dots = Number(settings.width) === 58 ? 336 : 504;
    await sendTcp(settings.ip, 9100, escposBuffer(await rasterize(job, dots)));
    return { ok: true };
  } catch (err) { return { ok: false, err: String(err.message || err) }; }
});
