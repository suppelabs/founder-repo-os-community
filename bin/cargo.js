'use strict';
// Static evidence only. Do not invoke cargo metadata or build scripts.
module.exports = ({read,exists,listDir,entries,readCargo,inspectRust}) => {
  if (!exists('Cargo.toml')) return null;
  const manifest=read('Cargo.toml');
  const workspace=/^\s*\[workspace\]\s*(?:#.*)?$/m.test(manifest);
  const pkg=/^\s*\[package\]\s*(?:#.*)?$/m.test(manifest);
  const nativeEvidence=inspectRust?.();
  if(nativeEvidence)return {workspace,pkg,...nativeEvidence};
  const queue=[''];
  const skip=/^(?:\.|target$|node_modules$|vendor$|dist$|build$|fixtures?$|examples?$|benches?$)/;
  let budget=6000,remaining=8*1024*1024,tests=0,assertions=false,manifests=0,limited=false;
  while (queue.length && budget>0 && remaining>0) {
    const dir=queue.shift();
    const types=entries && new Map(entries(dir||'.').map(e=>[e.name,e]));
    for (const entry of (types?[...types.keys()]:listDir(dir||'.')).sort()) {
      if (--budget<0 || remaining<=0) break;
      if (skip.test(entry) || types?.get(entry).isSymbolicLink()) continue;
      const name=dir?dir+'/'+entry:entry;
      if (entry==='Cargo.toml') manifests++;
      else if (entry.endsWith('.rs')) {
        const native=readCargo?.(name,remaining);
        const text=native ? '' : read(name);
        const length=native?.length??text.length;
        if (!length) limited=true;
        const code=native?.code??text.slice(0,remaining).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|r(#{1,8})"[\s\S]*?"\1|"(?:\\.|[^"\\])*"/g,' ');
        remaining-=length;
        const attributes=code.match(/^[ \t]*#\s*\[\s*(?:\w+::)*test\s*(?:\([^\]\n]*\))?\s*\]/gm);
        if (attributes) {
          tests+=attributes.length;
          if (/\b(?:assert(?:_eq|_ne|_matches)?|prop_assert(?:_eq|_ne)?|assert_abs_diff_eq)!\s*[(\[{]/.test(code)) assertions=true;
        }
      } else if ((!types || types.get(entry).isDirectory()) && !entry.includes('.') && dir.split('/').length<8 && queue.length<1000) queue.push(name);
    }
  }
  return {workspace,pkg,tests,assertions,manifests,limited:limited||remaining<=0||budget<=0};
};
