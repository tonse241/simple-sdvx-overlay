'use strict';
function defaults(){
  const pad=arcade=>({
    device:'', buttons:arcade?['b2','b3','b4','b5','b6','b7']:['b15','b5','b6','b16','b12','b1'],
    type:arcade?'dial':'stick', axes:arcade?[0,1]:[0,2], gains:arcade?[360/65536,360/65536]:[1,1]
  });
  return {mode:'mouse',gamepad:pad(false),cloud:pad(true), mouse:[0,0],
    digital:false, keys:['q','w','o','p'], speed:360};
}
function validate(p){
  const array=(a,n,f)=>Array.isArray(a)&&a.length===n&&a.every(f);
  const unique=a=>new Set(a).size===a.length;
  const gain=v=>Number.isFinite(v)&&Math.abs(v)<=3600;
  if(!p||!['mouse','gamepad','cloud'].includes(p.mode)||typeof p.digital!=='boolean'||
    !array(p.mouse,2,gain)||!array(p.keys,4,v=>typeof v==='string'&&/^[a-z0-9]{1,24}$/.test(v))||
    !unique(p.keys)||!Number.isFinite(p.speed)||p.speed<30||p.speed>1440)throw Error('Check keyboard knob settings.');
  for(const d of [p.gamepad,p.cloud]){
    if(!d||typeof d.device!=='string'||!/^([a-f0-9]{32}-\d+)?$/.test(d.device)||
       !array(d.buttons,6,b=>typeof b==='string'&&/^(b[1-9]\d{0,2}|h\d+[urdl]|a\d+[pn])$/.test(b))||
       !unique(d.buttons)||!['stick','dial'].includes(d.type)||
       !array(d.axes,2,v=>Number.isInteger(v)&&v>=0&&v<64)||!unique(d.axes)||
       !array(d.gains,2,v=>gain(v)&&v!==0))throw Error('Use different buttons and axes for each input.');
  }
  return p;
}
// Signed 16-bit SDL axes wrap from +32767 to -32768 on continuous encoders.
function delta(a,b){return ((b-a+32768)&65535)-32768}
function stick(v){
  const amount=Math.min(1,Math.abs(v/32767));
  return Math.sign(v)*Math.min(1,Math.max(0,amount-.18)/.82);
}
function digital(keys,held){
  return [0,2].map(i=>Number(held.has(keys[i+1]))-Number(held.has(keys[i])));
}
function calibrate(count,mouse){
  if(!Number.isFinite(count)||Math.abs(count)<(mouse?10:1000))throw Error('Too little movement. Try five full turns again.');
  return 1800/count;
}
function axisWinner(scores){
  const rank=Object.keys(scores).sort((a,b)=>scores[b]-scores[a]);
  if(!rank.length||scores[rank[0]]<4000||scores[rank[0]]<2*(scores[rank[1]]||0))return null;
  return Number(rank[0]);
}
function selectDevice(list,pad){
  if(pad?.device)return list.find(d=>d.key===pad.device);
  if(pad?.type==='stick')return list.find(d=>d.recent)||list.find(d=>d.standard)||list[0];
  return list.find(d=>!d.standard)||list[0];
}
function horizontalAxes(pad,device){
  return device?.standard && !pad.axes.every(n=>n===0||n===2)?[0,2]:pad.axes;
}
const xboxLabels=['A','B','X','Y','LB','RB','View','Menu','LS','RS','Up','Down','Left','Right','LT','RT'];
const psLabels=['X','Circle','Square','Triangle','L1','R1','Create','Options','L3','R3','Up','Down','Left','Right','L2','R2','PS','Mute','Touch','P1','P2','P3','P4'];
function buttonLabel(b,format){
  const labels=format==='ps5'?psLabels:xboxLabels;
  if(format&&b[0]==='b'&&labels[+b.slice(1)-1])return labels[+b.slice(1)-1];
  if(format&&/^a[02][pn]$/.test(b))return (b[1]==='0'?'LS':'RS')+(b[2]==='p'?'+':'-');
  if(b[0]==='b')return 'B'+b.slice(1);
  if(b[0]==='a')return 'A'+(+b.slice(1,-1)+1)+(b.endsWith('p')?'+':'−');
  return 'H'+(+b.slice(1,-1)+1)+b.at(-1).toUpperCase();
}
const inputs={defaults,validate,delta,stick,digital,calibrate,axisWinner,buttonLabel,selectDevice,horizontalAxes};
if(typeof module!=='undefined')module.exports=inputs;
