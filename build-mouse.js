const { execFileSync } = require('child_process');
const path = require('path');
const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET', 'Framework64', 'v4.0.30319', 'csc.exe');
execFileSync(compiler, ['/nologo','/optimize+','/target:exe','/out:RawMouse.exe','RawMouse.cs'], {stdio:'inherit'});
const fs = require('fs');
if (!fs.existsSync('SDL2.dll') || !fs.existsSync('README-SDL.txt')) {
  const dir=fs.mkdtempSync(path.join(require('os').tmpdir(),'sdvx-sdl-'));
  const zip=path.join(dir,'runtime.zip');
  try {
    execFileSync('powershell.exe',['-NoProfile','-Command',"$ProgressPreference='SilentlyContinue'; Invoke-WebRequest -UseBasicParsing 'https://github.com/libsdl-org/SDL/releases/download/release-2.32.10/SDL2-2.32.10-win32-x64.zip' -OutFile $env:SDL_DOWNLOAD"],{env:{...process.env,SDL_DOWNLOAD:zip}});
    if(require('crypto').createHash('sha256').update(fs.readFileSync(zip)).digest('hex')!=='6cf9706eefd0a4a06dc764007934d428afaf029fabdd408a9e646048c91e18fb')throw Error('SDL archive checksum mismatch');
    execFileSync('tar.exe',['-xf',zip,'SDL2.dll','README-SDL.txt']);
  } finally {fs.rmSync(zip,{force:true});fs.rmdirSync(dir)}
}
if(require('crypto').createHash('sha256').update(fs.readFileSync('SDL2.dll')).digest('hex')!=='b37740a72a7a9706216df9f0134894bb7a850b356fd149398c67d874cbcfacb4')throw Error('SDL runtime checksum mismatch');
execFileSync(compiler, ['/nologo','/optimize+','/platform:x64','/target:exe','/out:Controller.exe','Controller.cs'], {stdio:'inherit'});
