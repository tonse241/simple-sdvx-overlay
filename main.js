const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const { uIOhook, UiohookKey } = require('uiohook-napi');
const { loadConfig, saveConfig, prepareConfig, fields } = require('./config');
const icon = path.join(__dirname,'assets','knob.png');
if (app.isPackaged) app.setAppUserModelId('io.github.tonse241.simplesdvxoverlay');
const options = {
  dir: process.env.PORTABLE_EXECUTABLE_DIR || (app.isPackaged ? path.dirname(process.execPath) : app.getPath('userData')),
  bundled: path.join(__dirname, 'config.txt'), UiohookKey
};
options.template=require('fs').readFileSync(options.bundled,'utf8');
let {cfg, codeToKey} = loadConfig(options);
// A fresh install can pick up a gamepad without opening F1. Respect saved input modes.
let firstRun=!require('fs').existsSync(path.join(options.dir,'config.txt'));
let win, settings, mouse, retryTimer, saved, filter;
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
  contents.session.setPermissionRequestHandler((_wc,_permission,reply)=>reply(false));
  contents.session.setPermissionCheckHandler(()=>false);
  contents.setWindowOpenHandler(() => ({action:'deny'}));
  contents.on('will-navigate', event => event.preventDefault());
});
const {Router}=require('./controller');
const keyNames=Object.fromEntries(Object.entries(require('./config').keyTable(UiohookKey)).map(([k,n])=>[n,k]));
let capture='',padProcess,padRetry,clock;
function preview(m){
  if(firstRun&&!settings&&cfg.profiles.mode==='mouse'&&m.kind==='button'&&m.b[0]==='b'&&
     [...router.devices.values()].some(d=>d.key===m.device&&d.standard)){
    const profiles={...cfg.profiles,mode:'gamepad',digital:false};
    applyConfig({cfg:{...cfg,profiles,mouseLasers:false},codeToKey});
  }
  if(m.kind==='list'&&router.pad){updateClock();send('config-update',overlayConfig())}
  if(settings && !settings.isDestroyed() && (m.kind==='list'||m.kind==='error'||(((m.kind==='button'&&cfg.profiles.mode==='mouse')||capture===m.kind||(capture==='button'&&m.kind==='axis'))&&settings.isFocused())))
    settings.webContents.send('preview',m);
}
const router=new Router(send,preview);
function startPad(){
  if(!win||win.isDestroyed()||padProcess||(!settings&&!firstRun&&cfg.profiles.mode==='mouse'))return;
  const exe=path.join(app.isPackaged?process.resourcesPath:__dirname,'Controller.exe');
  const child=padProcess=require('child_process').spawn(exe,[String(process.pid)],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  const stream=require('readline').createInterface({input:child.stdout});
  stream.on('line',s=>{if(child===padProcess)router.line(s)});
  child.on('error',()=>{});
  child.once('close',()=>{
    stream.close();
    if(child!==padProcess)return;
    padProcess=null;
    router.disconnect();
    preview({kind:'error',message:'Controller unavailable. Reconnecting…'});
    padRetry=setTimeout(startPad,2500);
  });
}
function stopPad(){
  clearTimeout(padRetry);
  const child=padProcess;
  padProcess=null;
  if(child?.pid&&child.exitCode===null)child.kill();
  router.disconnect();
}
function overlayConfig() {
  if(!router.pad)return cfg;
  const names=router.pad.buttons.map(b=>require('./inputs').buttonLabel(b,router.active?.standard));
  return {...cfg,keys:{bt:names.slice(0,4),fx:names.slice(4)}};
}
ipcMain.handle('get-config',e=>e.sender===win?.webContents?overlayConfig():undefined);
const calibrationFilters=new Map();
let threshold=1;
ipcMain.on('capture',(e,kind,value)=>{
  if(e.sender!==settings?.webContents)return;
  calibrationFilters.clear();
  threshold=Number.isInteger(value)&&value>=1&&value<=100?value:1;
  capture=['mouse','button','key','axis'].includes(kind)?kind:'';
  if(kind==='mouse'&&!mouse)startMouse();
});

function openSettings() {
  if (settings) return settings.focus();
  saved={cfg,codeToKey};
  const bounds=win.getBounds();
  const area=require('electron').screen.getDisplayMatching(bounds).workArea;
  const right=bounds.x+bounds.width+8, left=bounds.x-668;
  const x=right+660<=area.x+area.width?right:Math.max(area.x,left);
  settings = new BrowserWindow({
    x,y:Math.max(area.y,Math.min(bounds.y,area.y+area.height-700)),
    icon,
    parent:win, width:660, height:700, minWidth:560, minHeight:430,
    title:'Simple SDVX Overlay Settings', backgroundColor:'#0b0e14', autoHideMenuBar:true,
    webPreferences:{preload:path.join(__dirname,'settings-preload.js')}
  });
  settings.removeMenu();
  settings.on('blur',()=>{capture='';settings?.webContents.send('preview',{kind:'cancel'})});
  settings.on('closed', () => {
    settings = null; capture='';
    if(saved&&!win.isDestroyed())applyConfig(saved);
    saved=null;
    if(cfg.profiles.mode==='mouse'&&!firstRun)stopPad();
    if(cfg.profiles.mode!=='mouse'||!cfg.mouseLasers||cfg.profiles.digital)stopMouse();
  });
  startPad();
  settings.webContents.on('render-process-gone',()=>settings?.close());
  settings.loadFile('settings.html');
}
ipcMain.handle('settings-read', e => {
  if (e.sender !== settings?.webContents) return;
  router.choose();
  return {values:fields(cfg), defaults:fields(loadConfig({...options,source:''}).cfg)};
});
function applyConfig(next){
  const prev=cfg;
  if(JSON.stringify(prev)===JSON.stringify(next.cfg))return;
  ({cfg,codeToKey}=next);
  if(JSON.stringify(prev.profiles)!==JSON.stringify(cfg.profiles))router.configure(cfg.profiles);
  updateClock();
  if(!cfg.mouseLasers)stopMouse();
  else if(!mouse)startMouse();
  else if(['swapAxes','invertLeft','invertRight','mouseThreshold'].some(k=>prev[k]!==cfg[k]))
    filter=require('./lasers').createFilter(cfg);
  if(prev.scale!==cfg.scale||prev.trailHeight!==cfg.trailHeight){
    win.setContentSize(Math.round(430*cfg.scale),Math.round((cfg.trailHeight+310)*cfg.scale));
    win.webContents.setZoomFactor(cfg.scale);
  }
  if(prev.alwaysOnTop!==cfg.alwaysOnTop)win.setAlwaysOnTop(cfg.alwaysOnTop);
  send('config-update',overlayConfig());
}
ipcMain.handle('settings-preview',(e,values)=>{
  if(!saved||e.sender!==settings?.webContents)return 'Invalid window';
  try{applyConfig(prepareConfig(options,values).result);return null}
  catch(err){return err.message}
});
ipcMain.handle('settings-save', (e,values) => {
  if (e.sender !== settings?.webContents) return 'Invalid window';
  try { applyConfig(saveConfig(options,values)); firstRun=false; saved=null; }
  catch(err) { return err.code ? 'Cannot save config.txt. Move the overlay to a writable folder.' : err.message; }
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
  if ((capture!=='mouse' && (!cfg.mouseLasers || cfg.profiles.mode!=='mouse' || cfg.profiles.digital)) || process.platform !== 'win32') return;
  clearTimeout(retryTimer);
  filter = require('./lasers').createFilter(cfg);
  const exe = path.join(app.isPackaged ? process.resourcesPath : __dirname, 'RawMouse.exe');
  const child = mouse = require('child_process').spawn(exe,[String(process.pid)],{
    windowsHide:true,stdio:['ignore','pipe','inherit']
  });
  const lines = require('readline').createInterface({input:child.stdout});
  lines.on('line', line => {
    if (mouse !== child) return;
    const [x,y,source]=line.split(' ');
    if(capture==='mouse'){
      if(!calibrationFilters.has(source))calibrationFilters.set(source,require('./lasers').createFilter({mouseThreshold:threshold}));
      const v=calibrationFilters.get(source)(x+' '+y);
      if(v?.some(Boolean))preview({kind:'mouse',source,x:v[0],y:v[1]});
    }
    if(cfg.profiles.mode!=='mouse'||cfg.profiles.digital||!cfg.mouseLasers)return;
    const d = filter(x+' '+y);
    if(d&&d.some(Boolean))send('laser',d.map((v,i)=>v*(cfg.profiles.mouse[i]||cfg.knobSpeed)));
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
function updateClock(){
  const p=cfg.profiles;
  const needed=!verify&&(p.digital||(router.pad&&(router.active?.standard||router.pad.type==='stick')));
  if(needed&&!clock){
    router.last=performance.now();
    clock=setInterval(()=>router.tick(performance.now()),8);
  }else if(!needed&&clock){clearInterval(clock);clock=null}
}
function refresh() {
  capture='';
  router.configure(cfg.profiles);
  updateClock();
  if(!verify&&(firstRun||cfg.profiles.mode!=='mouse'))startPad();
  stopMouse();
  win.setContentSize(Math.round(430*cfg.scale), Math.round((cfg.trailHeight+310)*cfg.scale));
  win.setAlwaysOnTop(cfg.alwaysOnTop);
  const chroma = process.argv.includes('--chroma');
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
        const padTest=require('child_process').execFileSync(path.join(process.resourcesPath,'Controller.exe'),
          ['--test-ps5'],{encoding:'utf8',windowsHide:true,timeout:10000});
        if (!ready || result.trim() !== '10 -1' || !padTest.includes(' ps5') || !/b -?\d+ 14 1/.test(padTest)) throw Error('Portable self-test failed');
        require('fs').writeFileSync(path.join(options.dir,'portable-test.ok'),process.versions.electron,{flag:'wx'});
        app.quit();
      } catch (err) { console.error(err); app.exit(1); }
      return;
    }
    startMouse();
  });
  win.once('closed',()=>{stopMouse();stopPad();clearInterval(clock)});
  function key(e,down){
    const name=keyNames[e.keycode];
    if(!name)return;
    if(down && capture && settings?.isFocused()){
      if(capture==='key'&&!['escape','f1'].includes(name))preview({kind:'key',name});
      return;
    }
    const p=cfg.profiles;
    if(p.digital&&p.keys.includes(name)){
      router.tick(performance.now());
      if(down)router.held.add(name);else router.held.delete(name);
    }
    const k=codeToKey[e.keycode];
    if(k&&p.mode==='mouse')send('key',{t:down?'down':'up',k});
  }
  uIOhook.on('keydown',e=>key(e,true));
  uIOhook.on('keyup',e=>key(e,false));
  require('electron').powerMonitor.on('suspend',()=>{
    router.reset();
    for(const k of Object.values(codeToKey))send('key',{t:'up',k});
  });
  if (!verify) uIOhook.start();
  refresh();
});
app.on('window-all-closed', () => { if (!verify) uIOhook.stop(); app.quit(); });
