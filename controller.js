'use strict';
const {delta,stick,digital,buttonLabel,selectDevice,horizontalAxes}=require('./inputs');
class Router {
  constructor(send,preview){
    this.send=send;
    this.preview=preview;
    this.devices=new Map();
    this.held=new Set();
  }
  configure(p){
    this.reset();
    this.p=p;
    this.pad=p.mode==='mouse'?null:p[p.mode];
    this.choose();
  }
  reset(){
    this.held.clear();
    if(this.pad)for(const b of this.pad.buttons)if(this.active?.held.has(b))this.send('key',{t:'up',k:buttonLabel(b,this.active?.standard)});
    this.last=performance.now();
  }
  choose(){
    const all=[...this.devices.values()];
    const next=selectDevice(all,this.pad);
    if(next!==this.active)this.reset();
    this.active=next;
    this.preview({kind:'list',list:all.map(({key,name,axes,xbox,standard,recent})=>({key,name,xbox,standard,recent,count:axes.length}))});
  }
  disconnect(){
    this.devices.clear();
    this.choose();
  }
  button(d,b,on){
    if(d.held.has(b)===on)return;
    if(on)d.held.add(b);else d.held.delete(b);
    // Only intentional button presses can switch pads. Never switch on stick drift.
    if(on&&b[0]!=='a'&&((this.p.mode==='gamepad'&&!this.pad.device&&this.pad.type==='stick')||
       (this.p.mode==='mouse'&&d.standard&&!this.p.gamepad.device))){
      if(!d.recent){
        for(const device of this.devices.values())device.recent=device===d;
        this.choose();
      }
    }
    if(on)this.preview({kind:'button',device:d.key,b});
    if(this.pad&&this.active===d&&this.pad.buttons.includes(b))
      this.send('key',{t:on?'down':'up',k:buttonLabel(b,d.standard)});
  }
  line(line){
    const [op,num,arg,value,initial,format]=line.split(' ');
    const id=Number(num);
    if(op==='+'){
      let i=0;
      while([...this.devices.values()].some(d=>d.key===arg+'-'+i))i++;
      const name=Buffer.from(value,'base64').toString('utf8')||'Controller';
      const axes=initial?initial.split(',').map(Number):[];
      this.devices.set(id,{key:arg+'-'+i,name,axes,standard:format,xbox:format==='xbox',held:new Set()});
      this.choose();
      return;
    }
    const d=this.devices.get(id);
    if(!d)return;
    const n=+arg,v=+value;
    if(op==='-'){this.devices.delete(id);this.choose();return}
    if(op==='b')this.button(d,'b'+(n+1),!!v);
    if(op==='h')[...'urdl'].forEach((k,i)=>this.button(d,'h'+n+k,!!(v&(1<<i))));
    if(op!=='a'||n>=d.axes.length)return;
    if(d.standard&&n!==0&&n!==2)return;
    const old=d.axes[n];
    d.axes[n]=v;
    const step=delta(old,v);
    if(!step)return;
    this.preview({kind:'axis',device:d.key,n,v,step,change:v-old});
    if(d.standard){
      for(const sign of [-1,1]){
        const b='a'+n+(sign>0?'p':'n');
        this.button(d,b,v*sign>(d.held.has(b)?10000:16000));
      }
      return;
    }
    if(this.active!==d||!this.pad)return;
    if(this.pad.type==='dial'){
      const i=this.pad.axes.indexOf(n);
      if(i!==-1&&!this.p.digital){
        const out=[0,0];
        out[i]=step*this.pad.gains[i];
        this.send('laser',out);
      }
    }else for(const sign of [1,-1]){
      const b='a'+n+(sign>0?'p':'n');
      this.buttonAxis(d,b,v*sign>(d.held.has(b)?12000:21000));
    }
  }
  buttonAxis(d,b,on){
    if(!this.pad.buttons.includes(b)||d.held.has(b)===on)return;
    if(on)d.held.add(b);else d.held.delete(b);
    this.send('key',{t:on?'down':'up',k:buttonLabel(b)});
  }
  tick(now){
    const dt=Math.min(50,now-this.last)/1000;
    this.last=now;
    let speeds;
    if(this.p.digital)speeds=digital(this.p.keys,this.held);
    else if(this.active&&this.pad&&(this.active.standard||this.pad.type==='stick'))
      speeds=horizontalAxes(this.pad,this.active).map((n,i)=>stick(this.active.axes[n]||0)*Math.sign(this.pad.gains[i]));
    if(speeds?.some(Boolean))this.send('laser',speeds.map(v=>v*this.p.speed*dt));
  }
}
module.exports={Router};
