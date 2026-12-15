'use strict';
const api=window.preferences;
const ids=['bt1','bt2','bt3','bt4','fx1','fx2'];
const titles=['BT-A','BT-B','BT-C','BT-D','FX-L','FX-R'];
const panel=i=>tabs[i][1];
const status=msg=>$('#status').textContent=msg;
let keyboardChoice=false, pending, revision=0, saving=false;
let prefs=inputs.defaults(), keys=[], devices=[], task=null, draft;
const pad=()=>prefs.mode==='mouse'?null:prefs[prefs.mode];
const selected=()=>inputs.selectDevice(devices,pad());
const side=i=>i?'Right · Pink':'Left · Blue';
const sideClass=i=>i?'pink':'blue';
function button(parent,text,fn){
 const b=document.createElement('button');
 b.type='button';b.textContent=text;b.onclick=fn;parent.append(b);return b;
}
panel(0).insertAdjacentHTML('beforeend',`
 <div class="cards"></div>
 <div id="hardware">
  <label>Controller<select id="device"></select></label>
  <label>Knob input<select id="kind"><option value="dial">Continuous knobs</option><option value="stick">Analog sticks</option></select></label>
 </div><p id="info"></p><p class="hint">Set BT and FX in Binds. Changes are shown on the overlay as you edit.</p>`);
const modes=['mouse','gamepad','cloud'];
const modeButtons=modes.map((mode,i)=>{
 const b=button($('.cards'),'',()=>{
   stopCapture();prefs.mode=mode;prefs.digital=mode==='mouse'&&keyboardChoice;update();
 });
 b.innerHTML='<span class="icon">'+['⌨','✜','◉  ◉'][i]+'</span><span>'+['Keyboard & mouse','Joystick / Gamepad','eAcloud'][i]+'</span>';
 return b;
});
$('#device').onchange=e=>{
 pad().device=e.target.value;
 update();
};
$('#kind').onchange=e=>{
 const d=pad();
 d.type=e.target.value;d.gains=d.type==='dial'?[360/65536,360/65536]:[1,1];d.axes=[0,d.type==='dial'?1:2];
 update();
};
panel(1).insertAdjacentHTML('beforeend','<div class="binder"></div><p id="bindHelp"></p><label id="sourceRow">Knob input<select id="source" style="width:52%"><option value="mouse">Mouse knobs</option><option value="keyboard">Keyboard knobs</option></select></label>');
const buttons=titles.map((title,i)=>button($('.binder'),title,()=>listen(i,false)));
panel(2).insertAdjacentHTML('afterbegin','<p id="knobHelp"></p><div id="axisRows"></div>');
panel(1).insertAdjacentHTML('beforeend',`
 <fieldset id="keyboardKnobs" aria-label="Keyboard knobs" disabled>
  <label>Rotation speed (&deg;/s)<input id="rate" type="number" min="30" max="1440" required></label>
  <div id="directions"></div>
 </fieldset>`);
const speedRow=$('#rate').parentElement;
$('#source').onchange=e=>{
 keyboardChoice=e.target.value==='keyboard';
 prefs.digital=!pad()&&keyboardChoice;
 update();
};
$('#rate').oninvalid=()=>show(pad()?2:1);
for(let i=0;i<4;i++){
 const b=button($('#directions'),'',()=>listen(i,true));
 b.className=sideClass(i>>1);
 const label=document.createElement('span');
 label.textContent=(i<2?'Blue':'Pink')+(i%2?' right':' left');
 b.append(label,document.createElement('b'));
}
function updateDevice(){
 const d=pad(),el=$('#device');
 $('#hardware').hidden=!d;
 if(!d){$('#info').textContent='Press a button on your Xbox or DualSense to select Gamepad, or use Binds for mouse and keyboard.';return}
 el.replaceChildren(new Option('Automatic',''));
 devices.forEach((v,i)=>el.add(new Option((i+1)+' · '+v.name,v.key)));
 if(d.device&&!selected())el.add(new Option('Saved controller · offline',d.device));
 el.value=d.device;$('#kind').value=d.type;
 const device=selected();
 $('#kind').disabled=!!device?.standard;
 if(device?.standard){
  $('#kind').value='stick';
  $('#info').textContent=device.name+' connected. '+(d.device?'':'Press a button to switch controllers. ')+(device.standard==='ps5'?'L2 and R2':'LT and RT')+' act as buttons.';
  return;
 }
 $('#info').textContent=(!device?'Waiting for a controller. Connect it to bind buttons and detect axes.':
 device.name+' · '+device.count+' axes'+(d.axes.some(n=>n>=device.count)?' · Detect both axes in Knobs.':''))+
 (prefs.mode==='cloud'?' Set your hardware to eAcloud first.':' Use analog sticks for Xbox / DualSense or continuous knobs for an arcade controller.');
}
function update(notify=true){
 const d=pad();
 updateDevice();
 modeButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(modes[i]===prefs.mode)));
 buttons.forEach((b,i)=>{
  b.textContent=d?inputs.buttonLabel(d.buttons[i],selected()?.standard):keys[i].toUpperCase();
  const name=document.createElement('b');name.textContent=titles[i];b.prepend(name);
 });
 const standard=d&&selected()?.standard;
 $('#bindHelp').textContent=standard?selected().name+' - Press a button, trigger or D-pad direction, or move a stick left (-) or right (+). Assigned inputs swap places.':(d?'Press a controller button or D-pad direction.'+(d.type==='stick'?' Triggers and stick directions can also be bound.':''):'Press a keyboard key. F1 and Esc are reserved.')+' Choosing an assigned button swaps the two bindings.';
 $('#sourceRow').hidden=!!d;
 $('#source').value=prefs.digital?'keyboard':'mouse';
 const keyboard=$('#keyboardKnobs');
 keyboard.hidden=!!d;
 keyboard.disabled=!prefs.digital;
 if(standard||d?.type==='stick')panel(2).append(speedRow);
 else keyboard.insertBefore(speedRow,$('#directions'));
 $('#rate').disabled=!prefs.digital&&!standard&&d?.type!=='stick';
 $('#directions').querySelectorAll('button').forEach((b,i)=>{
  b.disabled=!prefs.digital;
  b.querySelector('b').textContent=prefs.keys[i].toUpperCase();
 });
 const dial=!standard&&d?.type==='dial';
 $('#knobHelp').textContent=prefs.digital?'Keyboard knobs are active. Change keys and speed in Binds.':
 d?(dial?'Detect each knob separately. Then calibrate with five full clockwise turns.':'Detect each stick by moving it sideways. Position controls speed. Center cancels motion.'):
 'Calibrate each mouse axis separately. Calibrated values override manual rotation. Set swap and inversion before calibrating.';
 const rows=$('#axisRows');rows.replaceChildren();rows.hidden=prefs.digital;
 for(let i=0;i<2;i++){
  const row=document.createElement('div');row.className='row';rows.append(row);
  const text=document.createElement('strong');text.className=sideClass(i);
  const gain=d?d.gains[i]:prefs.mouse[i];
  text.textContent=side(i);
  const sub=document.createElement('div');sub.className='hint';
  sub.textContent=(standard?(inputs.horizontalAxes(d,selected())[i]===0?'LS horizontal':'RS horizontal'):d?'Axis '+(d.axes[i]+1):((i^Number(controls.mouse_swap_axes.checked))?'Y':'X'))+' · '+
   (d&&!dial?(gain<0?'Inverted':'Normal'):(!gain?'Manual':Math.abs(360/gain).toFixed(1)+' counts / turn'+(gain<0?' · reversed':'')));
  text.append(sub);row.append(text);
  if(d)button(row,'Detect',()=>beginAxis(i,true));
  if(!d||dial)button(row,'Calibrate',()=>beginAxis(i,false));
  if(d)button(row,'Invert',()=>{d.gains[i]*=-1;update()});
  else if(gain)button(row,'Reset',()=>{prefs.mouse[i]=0;update()});
 }
 panel(2).querySelector('p:not(#knobHelp)').hidden=!!d||prefs.digital;
 for(const el of panel(2).querySelectorAll('input'))el.parentElement.hidden=el!==$('#rate')&&el.name!=='mouse_hold_ms'&&(!!d||prefs.digital);
 if(notify)schedulePreview();
}
controls.mouse_swap_axes.onchange=()=>{prefs.mouse=[0,0];update()};
function stopCapture(){
 task=null;api.capture('');$('#guide').hidden=true;$('#save').disabled=!draft;
 $('main').inert=false;$('nav').inert=false;$('#reset').disabled=false;status('');
}
function begin(kind,info,title,confirm){
 stopCapture();
 task={kind,...info};
 $('#guide').hidden=false;$('#guide p').textContent=title;$('#meter').textContent='';
 $('#ok').hidden=!confirm;$('#ok').onclick=confirm;
 $('main').inert=true;$('nav').inert=true;$('#reset').disabled=true;$('#save').disabled=true;
 api.capture(kind,+controls.mouse_threshold.value);
}
$('#stop').onclick=stopCapture;
function listen(i,digital){
 if(digital&&!prefs.digital)return;
 const controller=!digital&&pad();
 if(controller&&!selected())return status('Connect a controller in Input first.');
 const title=digital?(i<2?'Blue':'Pink')+(i%2?' right':' left'):titles[i];
 begin(controller?'button':'key',{i,digital,device:selected()?.key},
   title+' — Press a '+(controller?'controller button':'keyboard key')+'. Esc to cancel.');
}
function bind(value){
 const {digital,i}=task;
 const group=digital?prefs.keys:pad()?pad().buttons:keys;
 const other=group.indexOf(value);
 if(other!==-1)group[other]=group[i];
 group[i]=value;
 stopCapture();update();
}
function beginAxis(i,detect){
 const d=pad();
 if(!d&&!controls.mouse_threshold.reportValidity())return;
 if(d&&!selected())return status('Connect a controller in Input first.');
 if(d&&!detect&&d.axes[i]>=selected().count)return status('Detect this knob first.');
 const stick=selected()?.standard||d?.type==='stick';
 begin(d?'axis':'mouse',{i,detect,device:selected()?.key,scores:{},sums:{},total:0},
   side(i)+' — '+(detect?(stick?'Move only this stick left and right, then confirm.':'Turn only this knob, then confirm.'):'Turn clockwise exactly five times. Press Enter or click Confirm without moving the knob again.'),finishAxis);
}
function finishAxis(){
 const {i,scores,sums,detect}=task;
 const d=pad();
 if(detect){
  const n=inputs.axisWinner(scores);
  if(n===null)return status('Move only the selected axis a little farther, then confirm.');
  if(selected()?.standard)d.axes=[...inputs.horizontalAxes(d,selected())];
  if(n===d.axes[1-i]){d.axes[1-i]=d.axes[i];d.gains[1-i]=d.gains[i]}
  if(n!==d.axes[i])d.gains[i]=d.type==='dial'?360/65536:1;
  d.axes[i]=n;
 }else{
  const source=Object.keys(sums).sort((a,b)=>Math.abs(sums[b])-Math.abs(sums[a]))[0];
  try{
   const g=inputs.calibrate(d?task.total:sums[source],!d);
   if(d)d.gains[i]=g;
   else prefs.mouse[i]=g;
  }catch(e){return status(e.message)}
 }
 stopCapture();update();
}
api.preview(m=>{
 if(m.kind==='list'){
  const old=selected()?.key;
  devices=m.list;
  if(draft&&old!==selected()?.key)update(false);
  else updateDevice();
  if(task?.kind==='button'&&!pad()?.device&&selected()?.recent)task.device=selected().key;
  if(task?.device&&task.device!==selected()?.key){stopCapture();status('Controller disconnected. Try again.')}
  return;
 }
 if(m.kind==='error'){stopCapture();status(m.message);return}
 if(!task&&m.kind==='button'&&draft&&!panel(0).hidden&&prefs.mode==='mouse'&&
    !prefs.gamepad.device&&m.b[0]==='b'&&devices.some(d=>d.key===m.device&&d.standard)){
  prefs.gamepad.type='stick';
  modeButtons[1].click();
  return;
 }
 if(!task)return;
 if(m.kind==='cancel'){stopCapture();return}
 if(m.device&&m.device!==task.device)return;
 if(m.kind==='key'&&task.kind==='key')return bind(m.name);
 if(task.kind==='button'){
  if(m.kind==='button')bind(m.b);
  else if(m.kind==='axis'&&!selected()?.standard&&pad().type==='stick'&&Math.abs(m.v)>23000&&Math.abs(m.v-m.change)<=23000)
   bind('a'+m.n+(m.v>0?'p':'n'));
  return;
 }
 if(task.kind!==m.kind)return;
 const {i,scores,sums}=task;
 if(task.detect){
  scores[m.n]=(scores[m.n]||0)+Math.abs(!selected()?.standard&&pad().type==='dial'?m.step:m.change);
  const n=inputs.axisWinner(scores);
  $('#meter').textContent=n===null?'Listening…':'Axis '+(n+1)+' detected';
  return;
 }
 if(m.kind==='mouse'){
  const sign=controls[i?'mouse_invert_right':'mouse_invert_left'].checked?-1:1;
  const v=(i^Number(controls.mouse_swap_axes.checked))?m.y:m.x;
  sums[m.source]=(sums[m.source]||0)+sign*v;
  task.total=Math.max(...Object.values(sums).map(Math.abs));
 }else if(m.n===pad().axes[i])task.total+=m.step;
 $('#meter').textContent=Math.abs(task.total)+' counts measured';
});
function refreshOpacity(){
 const slider=controls.fill_opacity;
 slider.disabled=!controls.colored_fill.checked;
 $('#opacityValue').textContent=slider.value+'%';
 slider.setAttribute('aria-valuetext',slider.value+'%');
}
controls.fill_opacity.oninput=refreshOpacity;
controls.colored_fill.onchange=refreshOpacity;
function fill(values){
 draft=structuredClone(values);
 prefs=draft.input_profiles;keyboardChoice=prefs.digital&&prefs.mode==='mouse';prefs.digital=keyboardChoice;
 keys=ids.map(k=>draft[k]);
 for(const [k,e] of Object.entries(controls)){
  if(e.type==='checkbox')e.checked=values[k];else e.value=values[k];
 }
 refreshOpacity();
 $('#rate').value=prefs.speed;
 stopCapture();update();
}
show(0);
$('#cancel').onclick=()=>window.close();
addEventListener('keydown',e=>{
 if(e.key==='F1'){e.preventDefault();if(!e.repeat)window.close();return}
 if(task){
  e.preventDefault();if(e.repeat)return;
  if(e.key==='Escape')stopCapture();
  else if(e.key==='Enter'&&!$('#ok').hidden)finishAxis();
 }else if(e.key==='Escape'){e.preventDefault();window.close()}
});
api.read().then(({values,defaults})=>{
 fill(values);clearTimeout(pending);$('#reset').onclick=()=>{fill(defaults);show(0)};
});
function collect(){
 const values={};
 for(const [k,e] of Object.entries(controls))values[k]=e.type==='checkbox'?e.checked:e.value;
 ids.forEach((k,i)=>values[k]=keys[i]);
 if(!$('#rate').disabled)prefs.speed=+$('#rate').value;
 values.input_profiles=prefs;
 return values;
}
function schedulePreview(){
 clearTimeout(pending);
 const id=++revision;
 if(!draft||saving)return;
 pending=setTimeout(async()=>{
  if(saving||!$('#form').matches(':valid'))return;
  try{
   const error=await api.apply(collect());
   if(id===revision&&!task)status(error||'');
  }catch{if(id===revision)status('Preview unavailable.')}
 },16);
}
$('#form').addEventListener('input',schedulePreview);
$('#form').addEventListener('change',schedulePreview);
$('#form').onsubmit=async event=>{
 event.preventDefault();
 if(task||saving)return;
 clearTimeout(pending);revision++;saving=true;
 const values=collect();
 $('#save').disabled=true;
 try {
  const error=await api.save(values);
  if(error)status(error);
 } catch(e){status('Unable to apply settings.')}
 saving=false;$('#save').disabled=false;
};
