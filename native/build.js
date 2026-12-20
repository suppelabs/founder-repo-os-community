// Run from the trusted kit checkout. No network, build scripts or crates.
'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync:exec}=require('node:child_process');
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'frc-build-'));
try{
 const dest=process.argv[2];
 if(!dest)throw Error('Supply output filename');
 const file=path.join(tmp,'rules.js');
 fs.writeFileSync(file,exec(process.execPath,['native/bundle.js']));
 const mac=process.platform==='darwin';
 const flags=mac?['--cfg','portable']:[];
 const git=mac?exec('/usr/bin/xcrun',['--find','git'],{encoding:'utf8'}).trim():'';
 exec('rustc',['--edition=2021','-D','warnings','-O',...flags,'native/main.rs','-o',dest],
  {stdio:'inherit',env:{...process.env,FRC_BUNDLE:file,FRC_NODE:process.execPath,FRC_GIT:git}});
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
