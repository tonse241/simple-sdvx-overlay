const assert = require('node:assert/strict');
const {execFileSync} = require('child_process');
const path = require('path');
const {directions} = require('./lasers');
const {cfg:defaults} = require('./config').loadConfig({dir:__dirname,bundled:path.join(__dirname,'config.txt'),UiohookKey:{D:1,F:2,J:3,K:4,C:5,M:6}});
assert.deepEqual(defaults.warnings, []);
assert.equal(defaults.mouseThreshold,2);
const cfg = {...defaults,mouseThreshold:1};
const filter = require('./lasers').createFilter(defaults);
for(const [time,line,expected] of [
  [0,'1 0',[0,0]], [15,'-1 0',[0,0]],
  [30,'1 -1',[0,0]], [46,'1 0',[2,0]], [60,'0 -1',[0,-2]],
  [90,'1 0',[0,0]], [140,'1 0',[0,0]], [145,'-3 2',[-3,2]],
  [160,'2 -2',[2,-2]], [170,'bad',null]
]) assert.deepEqual(filter(line,time),expected);
assert.deepEqual(require('./lasers').createFilter(cfg)('1 -1',0),[1,-1]);
const sample = execFileSync(path.join(__dirname,'RawMouse.exe'),['--test'],{encoding:'utf8'}).trim();
assert.equal(sample,'10 -1');
assert.deepEqual(directions(sample,cfg),[10,-1]);
assert.deepEqual(directions('-1 0',cfg),[-1,0]);
assert.deepEqual(directions('0 1',cfg),[0,1]);
assert.deepEqual(directions('0 0',cfg),[0,0]);
assert.deepEqual(directions(sample,{...cfg,swapAxes:true}),[-1,10]);
assert.deepEqual(directions(sample,{...cfg,invertLeft:true}),[-10,-1]);
assert.deepEqual(directions(sample,{...cfg,invertRight:true}),[10,1]);
assert.deepEqual(directions(sample,{...cfg,mouseThreshold:2}),[10,0]);
assert.equal(directions('bad',cfg),null);
console.log('OK');

const fs=require('fs'),os=require('os');
const {loadConfig,fields,saveConfig}=require('./config');
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'sdvx-prefs-'));
const opts={dir,bundled:path.join(__dirname,'config.txt'),UiohookKey:{D:1,F:2,J:3,K:4,C:5,M:6,A:7}};
const init=loadConfig(opts);
assert.equal(fs.existsSync(init.file),false);
fs.writeFileSync(init.file,'# Configuracao\nknob_speed = 2.25\n');
const v=fields(loadConfig(opts).cfg);
assert.equal(v.knob_speed,2.25);
assert.throws(()=>saveConfig(opts,{...v,bt1:'f'}),/Duplicate/);
for (const invalid of ['1.5abc','Infinity','-1','11','0','1\\nscale = 3']) {
  assert.throws(()=>saveConfig(opts,{...v,knob_speed:invalid}));
}
assert.match(fs.readFileSync(init.file,'utf8'),/Configuracao/);
v.bt1='a';v.mouse_lasers=false;v.background='green';v.bt_color='#112233';
saveConfig(opts,v);
assert.deepEqual(fields(loadConfig(opts).cfg),v);
assert.match(fs.readFileSync(init.file,'utf8'),/Press F1/);
fs.unlinkSync(init.file);fs.rmdirSync(dir);
console.log('Preferences OK');
