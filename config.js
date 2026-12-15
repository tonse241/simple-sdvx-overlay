const fs = require('fs');
const path = require('path');

const ALIAS = {
  esc: 'escape', spc: 'space', del: 'delete', return: 'enter',
  left: 'arrowleft', right: 'arrowright', up: 'arrowup', down: 'arrowdown',
  pgup: 'pageup', pgdn: 'pagedown', lctrl: 'ctrl', rctrl: 'ctrlright',
  lshift: 'shift', rshift: 'shiftright', lalt: 'alt', ralt: 'altright',
  ';': 'semicolon', ',': 'comma', '.': 'period', '/': 'slash', '-': 'minus', '=': 'equal',
  '[': 'bracketleft', ']': 'bracketright', '\\': 'backslash', "'": 'quote', '`': 'backquote'
};
const KEY_DEFAULTS = { bt1: 'd', bt2: 'f', bt3: 'j', bt4: 'k', fx1: 'c', fx2: 'm' };
const KNOWN = new Set(['input_profiles',
  'knob_speed', 'mouse_lasers', 'mouse_swap_axes', 'mouse_invert_left', 'mouse_invert_right', 'mouse_threshold', 'mouse_hold_ms',
  ...Object.keys(KEY_DEFAULTS), 'trail_speed', 'trail_height', 'fx_trail_width', 'show_counters',
  'show_kps', 'colored_fill', 'fill_opacity', 'show_labels', 'panel', 'side_lasers', 'side_laser_opacity', 'bt_color', 'fx_color',
  'laser_left_color', 'laser_right_color', 'scale', 'background', 'always_on_top'
]);
const FALLBACK = '# Missing template. Using built-in defaults.\n';

// "chave = valor"; so linhas inteiras de comentario (# no comeco), pois cores usam #
function parseTxt(txt) {
  const o = Object.create(null);
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line[0] === '#' || line[0] === '[') continue;
    const i = line.indexOf('=');
    if (i < 1) continue;
    o[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  return o;
}

function keyTable(UiohookKey) {
  const t = Object.create(null);
  for (const [k, v] of Object.entries(UiohookKey)) if (typeof v === 'number') t[k.toLowerCase()] = v;
  for (let i = 1; i <= 9; i++) if (t[String(i)] === undefined) t[String(i)] = i + 1;   // scancodes dos digitos
  if (t['0'] === undefined) t['0'] = 11;
  return t;
}

function loadConfig({ dir, bundled, UiohookKey, source, template }) {
  const file = path.join(dir, 'config.txt');
  const warnings = [];
  let text = source;
  if (text === undefined) {
    try { text = fs.readFileSync(file, 'utf8'); }
    catch (err) {
      if (err.code !== 'ENOENT') warnings.push('Could not read config.txt');
      try { text = template ?? fs.readFileSync(bundled,'utf8'); } catch (_) { text=FALLBACK; }
    }
  }
  const raw = parseTxt(text.replace(/^\uFEFF/, ''));
  for (const k of Object.keys(raw)) if (!KNOWN.has(k)) warnings.push('Unknown option: ' + k);

  const num = (k, def, min, max) => {
    if (!(k in raw)) return def;
    const v = raw[k] === '' ? NaN : Number(raw[k].replace(',', '.'));
    if (!Number.isFinite(v)) { warnings.push(k + ': invalid value "' + raw[k] + '"'); return def; }
    if (v < min || v > max) warnings.push(k + ': expected ' + min + ' to ' + max);
    return Math.min(max, Math.max(min, v));
  };
  const bool = (k, def) => {
    if (!(k in raw)) return def;
    const v = raw[k].toLowerCase();
    if (['true', 'sim', '1', 'on', 'yes', 's'].includes(v)) return true;
    if (['false', 'nao', 'não', '0', 'off', 'no', 'n'].includes(v)) return false;
    warnings.push(k + ': use true or false (value "' + raw[k] + '")');
    return def;
  };
  const color = (k, def) => {
    if (!(k in raw)) return def;
    if (/^#[0-9a-f]{6}$/i.test(raw[k])) return raw[k].toLowerCase();
    warnings.push(k + ': invalid color "' + raw[k] + '" (use #rrggbb)');
    return def;
  };

  const table = keyTable(UiohookKey);
  const resolve = n => { n = n.toLowerCase(); n = Object.hasOwn(ALIAS,n) ? ALIAS[n] : n; return /^[a-z0-9]+$/.test(n) && table[n] !== undefined ? { name: n, code: table[n] } : null; };
  const names = {}, codeToKey = {}, used = new Set();
  for (const id of Object.keys(KEY_DEFAULTS)) {
    let r = id in raw ? resolve(raw[id]) : null;
    if (id in raw && !r) warnings.push(id + ': unknown key "' + raw[id] + '"');
    if (!r) r = resolve(KEY_DEFAULTS[id]);
    if (used.has(r.code)) warnings.push('Duplicate key: ' + r.name);
    used.add(r.code);
    names[id] = r.name;
    codeToKey[r.code] = r.name;
  }

  const bg = (raw.background || 'transparent').toLowerCase();
  if (!['transparent', 'green'].includes(bg)) warnings.push('background: use transparent or green');

  const inputs=require('./inputs');
  let profiles=inputs.defaults();
  if(raw.input_profiles) {
    try{profiles=inputs.validate(JSON.parse(raw.input_profiles))}
    catch(e){warnings.push('Invalid controller settings. '+e.message)}
  }
  if(profiles.mode!=='mouse')profiles.digital=false;
  if(profiles.digital)for(const name of profiles.keys){
    const k=resolve(name);
    if(!k||['escape','f1'].includes(k.name))warnings.push('Invalid knob key: '+name);
    else if(profiles.mode==='mouse'&&used.has(k.code))warnings.push('Duplicate key: '+name);
  }
  const cfg = {
    profiles,
    knobSpeed: num('knob_speed', 1.5, 0.01, 10),
    mouseLasers: profiles.mode==='mouse'&&!profiles.digital,
    swapAxes: bool('mouse_swap_axes', false),
    invertLeft: bool('mouse_invert_left', false),
    invertRight: bool('mouse_invert_right', false),
    mouseThreshold: Math.round(num('mouse_threshold', 2, 1, 100)),
    mouseHold: num('mouse_hold_ms', 90, 25, 400),
    keys: { bt: [names.bt1, names.bt2, names.bt3, names.bt4], fx: [names.fx1, names.fx2] },
    trailSpeed: num('trail_speed', 0.62, 0.05, 3),
    trailHeight: Math.round(num('trail_height', 340, 100, 800)),
    fxTrailWidth: num('fx_trail_width', 178, 20, 366),
    showKps: bool('show_kps', true),
    coloredFill: bool('colored_fill', false),
    fillOpacity: Math.round(num('fill_opacity', 30, 0, 100)),
    showLabels: bool('show_labels', true),
    panel: bool('panel', true),
    btColor: color('bt_color', '#2fdcff'),
    fxColor: color('fx_color', '#ffa23a'),
    laserLeftColor: color('laser_left_color', '#2fdcff'),
    laserRightColor: color('laser_right_color', '#ff2fa3'),
    scale: num('scale', 1, 0.3, 3),
    chroma: bg === 'green',
    alwaysOnTop: bool('always_on_top', false),
    warnings
  };
  return { cfg, codeToKey, file };
}

function fields(c) {
  return {
    input_profiles:c.profiles, bt1:c.keys.bt[0], bt2:c.keys.bt[1], bt3:c.keys.bt[2], bt4:c.keys.bt[3],
    fx1:c.keys.fx[0], fx2:c.keys.fx[1], trail_speed:c.trailSpeed,
    trail_height:c.trailHeight, fx_trail_width:c.fxTrailWidth,
    show_kps:c.showKps, panel:c.panel,
    colored_fill:c.coloredFill, fill_opacity:c.fillOpacity, show_labels:c.showLabels,
    bt_color:c.btColor, fx_color:c.fxColor, laser_left_color:c.laserLeftColor,
    laser_right_color:c.laserRightColor, scale:c.scale,
    background:c.chroma?'green':'transparent', always_on_top:c.alwaysOnTop,
    mouse_swap_axes:c.swapAxes, mouse_invert_left:c.invertLeft,
    mouse_invert_right:c.invertRight, mouse_threshold:c.mouseThreshold,
    mouse_hold_ms:c.mouseHold, knob_speed:c.knobSpeed
  };
}

function prepareConfig(options, values) {
  const template = options.template ?? fs.readFileSync(options.bundled,'utf8');
  const source = template.replace(/^(\w+) *= *.*$/gm, (_, key) => {
    const v = values[key];
    if (!['boolean','string','number'].includes(typeof v) || !String(v).trim() ||
        String(v).length > 40 || /[\r\n\0]/.test(String(v))) throw Error('Invalid setting: ' + key);
    return key + ' = ' + String(v).trim();
  });
  const full=source+'\n# Controller profiles and calibration\ninput_profiles = '+JSON.stringify(require('./inputs').validate(values.input_profiles))+'\n';
  const result = loadConfig({...options, source:full});
  if (result.cfg.warnings.length) throw Error(result.cfg.warnings.join(' • '));
  return {result,full};
}
function saveConfig(options, values) {
  const {result,full}=prepareConfig(options,values);
  const temp = result.file + '.' + require('crypto').randomUUID() + '.tmp';
  fs.writeFileSync(temp,full,{flag:'wx'});
  try { fs.renameSync(temp,result.file); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
  return result;
}
module.exports = { keyTable, loadConfig, parseTxt, fields, prepareConfig, saveConfig };
