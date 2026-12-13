const { execFileSync } = require('child_process');
const path = require('path');
const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
execFileSync(compiler, ['/nologo','/optimize+','/target:exe','/out:RawMouse.exe','RawMouse.cs'], {stdio:'inherit'});
