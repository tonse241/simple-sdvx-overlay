const groups=[
 ['Input','Choose the same mode on your controller and here. Each mode remembers its own bindings.'],
 ['Binds','Select a button, then press the input you want to use. Esc cancels.'],
 ['Knobs','Increase the threshold to filter small movements. Set it to 1 to turn filtering off.',
  ['knob_speed','Rotation (degrees per count)',.01,10,.01],
  ['mouse_threshold','Movement threshold',1,100],['mouse_hold_ms','Glow duration (ms)',25,400],
  ['mouse_swap_axes','Swap X and Y'],['mouse_invert_left','Invert left knob'],['mouse_invert_right','Invert right knob']],
 ['Colors','Click a swatch to change the button, trail or knob color.',
  ['colored_fill','Fill buttons and trails with outline color'],['fill_opacity','Fill opacity','range'],
  ['show_labels','Show button labels'],
  ['bt_color','BT buttons and trails','color'],['fx_color','FX buttons and trails','color'],
  ['laser_left_color','Left knob','color'],['laser_right_color','Right knob','color']],
 ['Trails','Speed controls how fast trails move upwards.',
  ['trail_speed','Speed (px/ms)',.05,3,.01],['trail_height','Height (px)',100,800],['fx_trail_width','FX width (px)',20,366]],
 ['Window','Choose green for OBS chroma key. Changes preview immediately. Close without saving to undo.',
  ['scale','Scale',.3,3,.01],['background','Background','select'],['always_on_top','Always on top'],
  ['panel','Show panel'],['show_kps','Show keys per second']]
];
const $=s=>document.querySelector(s), controls={}, tabs=[];
function show(index){
 stopCapture(); $('main').scrollTop=0;
 tabs.forEach(([b,p],i)=>{p.hidden=i!==index;b.setAttribute('aria-pressed',String(i===index))});
}
groups.forEach(([name,hint,...rows],index)=>{
 const b=document.createElement('button'), panel=document.createElement('section');
 b.type='button';b.textContent=name;b.onclick=()=>show(index);
 $('nav').append(b);$('main').append(panel);tabs.push([b,panel]);
 const help=document.createElement('p');help.textContent=hint;panel.append(help);
 for(const [key,title,type='checkbox',max,step=1] of rows){
  const el=controls[key]=document.createElement(type==='select'?'select':'input');
  el.name=key;
  if(type==='select')el.append(new Option('Transparent','transparent'),new Option('Green','green'));
  else if(typeof type==='number')Object.assign(el,{type:'number',min:type,max,step,required:true});
  else {el.type=type;if(type==='text'){el.required=true;el.maxLength=24;el.spellcheck=false}}
  el.oninvalid=()=>show(index);
  const label=document.createElement('label');label.append(title,el);panel.append(label);
  if(type==='range'){
   Object.assign(el,{min:0,max:100,step:1});
   const value=document.createElement('span');value.id='opacityValue';
   label.append(value);
  }
 }
});
