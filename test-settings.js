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
    const counter=document.querySelector('#kps');
    const css=getComputedStyle(counter);
    if(css.borderTopWidth!=='0px'||css.boxShadow!=='none'||css.backgroundColor!=='rgba(0, 0, 0, 0)'||
       css.backgroundImage!=='none'||getComputedStyle(counter,'::after').content!=='"KPS"')return false;
    const badge=counter.getBoundingClientRect();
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
  assert.equal(await js(w,'document.querySelector("nav [aria-pressed=true]").textContent'),'Input');
  assert.equal(await js(w,'document.querySelectorAll(".binder button").length'),6);
  assert.equal(await js(w,'tabs.some(([b])=>b.textContent==="Keyboard")'),false);
  assert.equal(await js(w,'panel(1).querySelectorAll("#keyboardKnobs :disabled").length'),5);
  await js(w,'show(1);$("#source").value="keyboard";$("#source").dispatchEvent(new Event("change"));true');
  assert.equal(await js(w,'panel(1).querySelectorAll("#keyboardKnobs :enabled").length'),5);
  await until(()=>js(overlay,'window.sdvx.getConfig().then(c=>c.profiles.digital&&!c.mouseLasers)'));
  await js(w,'show(3);controls.show_labels.click();true');
  await until(()=>js(overlay,'document.querySelectorAll(".key .k").length===0'));
  assert.equal(fs.existsSync(file),false);
  w.close();
  await until(()=>js(overlay,'document.querySelectorAll(".key .k").length===6'));
  assert.equal(await js(overlay,'window.sdvx.getConfig().then(c=>c.mouseLasers)'),true);
  w=await open();
  w.focus();
  await until(()=>w.isFocused());
  await js(w,'show(1);buttons[0].click();true');
  await delay(100);
  uIOhook.emit('keydown',{keycode:UiohookKey.A});
  uIOhook.emit('keyup',{keycode:UiohookKey.A});
  await until(()=>js(w,'keys[0]==="a"'));
  await js(w,'show(2);beginAxis(0,false);true');
  w.webContents.send('preview',{kind:'mouse',x:1200,y:0,source:'fake'});
  await js(w,'finishAxis();true');
  assert.equal(await js(w,'prefs.mouse[0]'),1.5);
  await js(w,'modeButtons[2].click();show(0);true');
  await until(()=>js(overlay,'window.sdvx.getConfig().then(c=>c.profiles.mode==="cloud")'));
  w.webContents.send('preview',{kind:'list',list:[{name:'Virtual',key:'test',count:4}]});
  await js(w,'show(2);beginAxis(1,true);true');
  w.webContents.send('preview',{kind:'axis',device:'test',n:3,step:15000});
  await js(w,'finishAxis();beginAxis(1,false);true');
  w.webContents.send('preview',{kind:'axis',device:'test',n:3,step:-18000});
  await js(w,'finishAxis();true');
  assert.equal(await js(w,'prefs.cloud.gains[1]'),-.1);
  await js(w,'show(1);buttons[1].click();true');
  w.webContents.send('preview',{kind:'button',device:'test',b:'b11'});
  assert.equal(await js(w,'prefs.cloud.buttons[1]'),'b11');
  await js(w,'modeButtons[0].click();show(2);true');
  await js(w,'document.querySelector("[name=knob_speed]").value="2.25";document.querySelector("#save").click();true');
  await until(()=>fs.existsSync(file)&&w.isDestroyed());
  assert.match(fs.readFileSync(file,'utf8'),/knob_speed = 2.25/);
  await until(()=>!overlay.webContents.isLoading());
  w=await open();
  assert.equal(await js(w,'prefs.cloud.gains[1]'),-.1);
  assert.equal(await js(w,'keys[0]'),'a');
  assert.equal(await js(w,'controls.knob_speed.value'),'2.25');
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
