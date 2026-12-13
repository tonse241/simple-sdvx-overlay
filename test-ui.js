const assert = require('node:assert/strict');
const vm = require('node:vm');
const html = require('fs').readFileSync(__dirname+'/overlay.html','utf8');
const nodes = [], strokes = [];
let frame;
const canvas = {scale(){},clearRect(){},beginPath(){},roundRect(x,y,w,h){assert.ok(w>0 && h>0)},fill(){},stroke(){strokes.push(this.strokeStyle)}};
function element(){
  const classes = new Set();
  const el = {dataset:{},style:{setProperty(){}},append(){},appendChild(){},querySelector:element,
    classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},
    getContext:()=>canvas};
  nodes.push(el);
  return el;
}
const kps = element();
const document = {body:element(),documentElement:element(),createElement:element,getElementById:id=>id==='kps'?kps:element(),querySelector:element};
let laser,key;
const sdvx = {getConfig:async()=>({mouseLasers:true,mouseHold:90,panel:false}),onLaser:f=>laser=f,onKey:f=>key=f};
async function test(){
  await vm.runInNewContext(html.split('<script>')[1].split('</script>')[0],{
    document,window:{sdvx},location:{search:''},performance,addEventListener(){},requestAnimationFrame(cb){frame=cb},setTimeout,clearTimeout
  });
  const active = k=>nodes.filter(el=>el.classList.contains(k)).length;
  const dirs = ()=>nodes.filter(e=>e.className?.startsWith('vol ')).map(el=>el.dataset.dir);
  const angles = ()=>nodes.filter(e=>e.className==='rotor').map(e=>e.style.transform);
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
  console.log('UI OK');
}
test().catch(err=>{console.error(err);process.exitCode=1});
