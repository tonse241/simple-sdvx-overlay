const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { loadConfig, saveConfig, fields } = require('./config');
const icon = path.join(__dirname,'assets','knob.png');
if (app.isPackaged) app.setAppUserModelId('io.github.tonse241.simplesdvxoverlay');
const options = {
  dir: process.env.PORTABLE_EXECUTABLE_DIR || (app.isPackaged ? path.dirname(process.execPath) : app.getPath('userData')),
  bundled: path.join(__dirname, 'config.txt'), UiohookKey
};
let {cfg, codeToKey} = loadConfig(options);
let win, settings, mouse, retryTimer;
let lastRecovery = -Infinity;
const verify = app.isPackaged && process.argv.includes('--verify-portable');
if (!verify && !app.requestSingleInstanceLock()) {
  app.quit();
  return;
}
app.on('second-instance', () => {
  const target = settings || win;
  if (!target || target.isDestroyed()) return;
  if (target.isMinimized()) target.restore();
  target.show();
  target.focus();
});
app.on('web-contents-created', (_, contents) => {
  contents.setWindowOpenHandler(() => ({action:'deny'}));
  contents.on('will-navigate', event => event.preventDefault());
});
ipcMain.handle('get-config', () => cfg);

function openSettings() {
  if (settings) return settings.focus();
  settings = new BrowserWindow({
    icon,
    parent:win, width:550, height:620, minWidth:460, minHeight:430,
    title:'Simple SDVX Overlay Settings', backgroundColor:'#0b0e14', autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'settings-preload.js')}
  });
  settings.removeMenu();
  settings.on('closed', () => { settings = null; });
  settings.loadFile('settings.html');
}
ipcMain.handle('settings-read', e => {
  if (e.sender !== settings?.webContents) return;
  return {values:fields(cfg), defaults:fields(loadConfig({...options,source:''}).cfg)};
});
ipcMain.handle('settings-save', (e,values) => {
  if (e.sender !== settings?.webContents) return 'Invalid window';
  try { ({cfg,codeToKey} = saveConfig(options,values)); }
  catch(err) { return err.code ? 'Cannot save config.txt. Move the overlay to a writable folder.' : err.message; }
  refresh();
  settings.close();
  return null;
});

function send(ch,m) {
  if (win && !win.isDestroyed()) win.webContents.send(ch,m);
}
function stopMouse() {
  clearTimeout(retryTimer);
  const old = mouse;
  mouse = null;
  if (old?.pid && old.exitCode === null) old.kill();
}
function startMouse(attempt = 0) {
  if (!cfg.mouseLasers || process.platform !== 'win32') return;
  const filter = require('./lasers').createFilter(cfg);
  const exe = path.join(app.isPackaged ? process.resourcesPath : __dirname, 'RawMouse.exe');
  const child = mouse = require('child_process').spawn(exe,[String(process.pid)],{
    windowsHide:true,stdio:['ignore','pipe','inherit']
  });
  const lines = require('readline').createInterface({input:child.stdout});
  lines.on('line', line => {
    if (mouse !== child) return;
    const d = filter(line);
    if (d && (d[0] || d[1])) send('laser',d);
  });
  child.on('error', err => console.error('RawMouse:',err.message));
  child.once('close', () => {
    lines.close();
    if (mouse !== child) return;
    mouse = null;
    if (attempt < 2 && !win.isDestroyed()) {
      retryTimer = setTimeout(() => startMouse(attempt + 1), 500 * (attempt + 1));
    } else send('laser',null);
  });
}
function refresh() {
  stopMouse();
  win.setContentSize(Math.round(430*cfg.scale), Math.round((cfg.trailHeight+310)*cfg.scale));
  win.setAlwaysOnTop(cfg.alwaysOnTop);
  const chroma = cfg.chroma || process.argv.includes('--chroma');
  win.loadFile('overlay.html',{query:chroma ? {chroma:'1'} : {}});
}
app.whenReady().then(() => {
  win = new BrowserWindow({
    icon,
    show:!verify, frame:false, hasShadow:false, transparent:true, backgroundColor:'#00000000',
    webPreferences:{backgroundThrottling:false,preload:path.join(__dirname,'preload.js')}
  });
  win.webContents.on('before-input-event',(event,input)=>{
    if (input.key === 'F1' && input.type === 'keyDown') {
      event.preventDefault();
      if (!input.isAutoRepeat) openSettings();
    }
  });
  win.webContents.on('render-process-gone', (_, details) => {
    stopMouse();
    if (details.reason === 'clean-exit' || win.isDestroyed()) return;
    const now = performance.now();
    if (now - lastRecovery < 15000) {
      require('electron').dialog.showErrorBox('Simple SDVX Overlay','Overlay could not recover. Please restart the app.');
      app.quit();
      return;
    }
    lastRecovery = now;
    refresh();
  });
  win.webContents.on('did-finish-load',async ()=>{
    win.webContents.setZoomFactor(cfg.scale);
    stopMouse();
    if (verify) {
      try {
        const result = require('child_process').execFileSync(path.join(process.resourcesPath,'RawMouse.exe'),
          ['--test'],{encoding:'utf8',windowsHide:true,timeout:5000});
        const ready = await win.webContents.executeJavaScript(`
          document.fonts.load('700 22px Rajdhani').then(fonts =>
            fonts.length > 0 && document.querySelectorAll('.key').length === 6 &&
            document.querySelectorAll('.rotor').length === 2)`);
        if (!ready || result.trim() !== '10 -1') throw Error('Portable self-test failed');
        require('fs').writeFileSync(path.join(options.dir,'portable-test.ok'),process.versions.electron,{flag:'wx'});
        app.quit();
      } catch (err) { console.error(err); app.exit(1); }
      return;
    }
    startMouse();
  });
  win.once('closed',stopMouse);
  uIOhook.on('keydown', e => { const k = codeToKey[e.keycode]; if (k && !settings?.isFocused()) send('key',{t:'down',k}); });
  uIOhook.on('keyup', e => { const k = codeToKey[e.keycode]; if (k) send('key',{t:'up',k}); });
  if (!verify) uIOhook.start();
  refresh();
});
app.on('window-all-closed', () => { if (!verify) uIOhook.stop(); app.quit(); });
