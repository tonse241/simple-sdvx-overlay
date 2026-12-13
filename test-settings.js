// Electron integration test. Use an isolated directory, never a player's preferences.
const {app,BrowserWindow}=require('electron');
const fs=require('fs'),path=require('path'),os=require('os'),assert=require('assert/strict');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sdvx-test-'));
process.env.PORTABLE_EXECUTABLE_DIR=dir;
const file=path.join(dir,'config.txt');
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(fn){
  for(let n=0;n<160;n++){ const value=await fn(); if(value)return value; await delay(75); }
  throw Error('Timed out: '+fn);
}
const windows=()=>BrowserWindow.getAllWindows();
const js=(w,script)=>w.webContents.executeJavaScript(script);
async function test(){
  const overlay=await until(()=>windows().find(w=>w.webContents.getURL().includes('overlay.html')&&!w.webContents.isLoading()));
  await until(()=>js(overlay,'document.querySelectorAll(".key").length===6'));
  assert.equal(fs.existsSync(file),false);
  assert.equal(await js(overlay,'document.querySelectorAll(".rotor").length'),2);
  const{uIOhook,UiohookKey}=require('uiohook-napi');
  for(const [event, count] of [['keydown',1],['keyup',0]]){
    uIOhook.emit(event,{keycode:UiohookKey.D});
    await until(async()=>await js(overlay,'document.querySelectorAll(".key.on").length')===count);
  }
  await until(()=>js(overlay,'document.getElementById("kps").textContent==="1"'));
  assert.ok(await js(overlay,`(() => {
    const badge=document.querySelector('.kps').getBoundingClientRect();
    return badge.top >= 0 && badge.right <= innerWidth && badge.bottom <= document.querySelector('#trail').getBoundingClientRect().top;
  })()`));
  assert.equal(await js(overlay, 'Array.from(document.querySelectorAll(".bt"),b=>b.textContent).join("")'), 'DFJK');
  assert.equal(await js(overlay, 'document.querySelectorAll(".bt .n").length'), 0);
  async function open(){
    overlay.webContents.emit('before-input-event',{preventDefault(){}},{type:'keyDown',key:'F1'});
    const w=await until(()=>windows().find(w=>w.webContents.getURL().includes('settings.html')&&!w.webContents.isLoading()));
    await until(()=>js(w,'document.querySelector("#save")?.disabled===false'));
    return w;
  }
  let w=await open();
  assert.equal(await js(w,'document.querySelectorAll("input,select").length'),25);
  await js(w,'document.querySelector("[name=knob_speed]").value="2.25";document.querySelector("#save").click();true');
  await until(()=>fs.existsSync(file)&&w.isDestroyed());
  assert.match(fs.readFileSync(file,'utf8'),/knob_speed = 2.25/);
  await until(()=>!overlay.webContents.isLoading());
  w=await open();
  assert.equal(await js(w,'document.querySelector("[name=knob_speed]").value'),'2.25');
  await js(w,'document.querySelector("#reset").click();true');
  assert.equal(await js(w,'document.querySelector("[name=knob_speed]").value'),'1.5');
  w.close();
  assert.match(fs.readFileSync(file,'utf8'),/knob_speed = 2.25/);
  fs.unlinkSync(file);fs.rmdirSync(dir);
  console.log('Settings integration OK');
  app.quit();
}
require('./main');
app.whenReady().then(test).catch(err=>{console.error(err);app.exit(1)});
