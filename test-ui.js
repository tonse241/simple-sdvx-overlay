const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('fs').readFileSync(__dirname+'/overlay.html','utf8');
const script = require('fs').readFileSync(__dirname+'/overlay.js','utf8');
assert.match(html,/connect-src 'none'/);
assert.doesNotMatch(html,/<script>/);
const nodes = [], strokes = [], fills = [];
let frame;
const canvas = {scale(){},clearRect(){},beginPath(){},roundRect(x,y,w,h){assert.ok(w>0 && h>0)},fill(){fills.push(this.fillStyle)},stroke(){strokes.push(this.strokeStyle)}};
function element(){
  const classes = new Set();
  const el = {dataset:{},style:{setProperty(){}},append(){},appendChild(){},replaceChildren(child){this.child=child},querySelector:element,
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
    getContext:()=>canvas};
  nodes.push(el);
  return el;
}
const css={};
const kps = element();
const document = {body:element(),documentElement:element(),createElement:element,getElementById:id=>id==='kps'?kps:element(),querySelector:element};
document.documentElement.style.setProperty=(k,v)=>css[k]=v;
let laser,key,appearance={};
const sdvx = {getConfig:async()=>({mouseLasers:true,mouseHold:90,panel:false,...appearance}),onLaser:f=>laser=f,onKey:f=>key=f};
async function test(){
  await vm.runInNewContext(script,{
    document,window:{sdvx},location:{search:''},performance,addEventListener(){},requestAnimationFrame(cb){frame=cb},setTimeout,clearTimeout
  });
  const active = k=>nodes.filter(el=>el.classList.contains(k)).length;
  const dirs = ()=>nodes.filter(e=>e.className?.startsWith('vol ')).map(el=>el.dataset.dir);
  const angles = ()=>nodes.filter(e=>e.className==='rotor').map(e=>e.style.transform);
  assert.equal(frame,undefined);
  laser([500,-20]);
  assert.deepEqual(angles(),['rotate(750deg)','rotate(-30deg)']);
  assert.deepEqual(dirs(),[1,-1]);
  assert.doesNotMatch(html,/class="(?:gem|laser )|\bbeams?\b/);
  assert.equal(angles().length,2);
  key({t:'down',k:'d'});
  assert.equal(active('on'),1);
  key({t:'down',k:'c'});
  frame(performance.now()+60);
  assert.equal(kps.textContent,'2');
  assert.deepEqual(strokes,['#ffa23a','#2fdcff']);
  key({t:'up',k:'c'});
  laser([-40,0]);
  assert.deepEqual(angles(),['rotate(690deg)','rotate(-30deg)']);
  assert.deepEqual(dirs(),[-1,-1]);
  key({t:'up',k:'d'});
  assert.equal(active('on'),0);
  frame(performance.now()+1100);
  assert.equal(kps.textContent,'0');
  await new Promise(r=>setTimeout(r,150));
  assert.deepEqual(dirs(),[undefined,undefined]);
  assert.equal(active('active'),0);
  assert.deepEqual(angles(),['rotate(690deg)','rotate(-30deg)']);
  assert.equal(fills[0],'rgba(0,0,0,.78)');
  for(const coloredFill of [false,true])for(const showLabels of [false,true])
  for(const [fillOpacity,hex,pressed] of [[undefined,'4d',50],[0,'00',0],[50,'80',70],[100,'ff',100]]){
    appearance={fillOpacity,coloredFill,showLabels,btColor:'#124567',fxColor:'#fedcba'};
    nodes.length=fills.length=strokes.length=0;
    await vm.runInNewContext(script,{
      document,window:{sdvx},location:{search:''},performance,addEventListener(){},requestAnimationFrame(cb){frame=cb},setTimeout,clearTimeout
    });
    assert.equal(css['--fill'],(fillOpacity??30)+'%');
    assert.equal(css['--pressed-fill'],pressed+'%');
    const buttons=nodes.filter(e=>e.className?.startsWith('key '));
    assert.equal(buttons.length,6);
    assert.equal(buttons.filter(e=>e.child).length,showLabels?6:0);
    assert.equal(active('filled-key'),coloredFill?6:0);
    for(const k of ['d','c']) key({t:'down',k});
    frame(performance.now()+60);
    assert.equal(active('on'),2);
    assert.deepEqual(strokes,['#fedcba','#124567']);
    assert.deepEqual(fills,coloredFill?['#fedcba'+hex,'#124567'+hex]:['rgba(0,0,0,.78)','rgba(0,0,0,.86)']);
  }
  console.log('UI and appearance OK');
}
test().catch(err=>{console.error(err);process.exitCode=1});
