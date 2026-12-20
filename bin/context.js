'use strict';
// Bound inference to literal paths. Unsupported selectors are never executed.
function guide(text) {
  const created = new Set();
  let example = false, foreign = false, fence = '', python = false;
  return text.replace(/<!--[\s\S]*?-->/g,'').split(/\r?\n/).map(line=>{
    if (/^\s*(?:\x60{3}|~~~)/.test(line)) {
      fence=fence?'':line.trim();
      if (/^(?:\x60{3}|~~~)py(?:thon)?\b/i.test(fence)) python=true;
      return line;
    }
    if (!fence && /^#{1,6}\s/.test(line)) {
      example=/\b(example|tutorial|quick ?start|walkthrough)\b/i.test(line);
      foreign=python=false;
      return '';
    }
    const made=/\.py/i.test(line) && /\b(?:create|save)(?: a| the| as| this| file)*\s+\x60?([\w.-]+\.py)\b/i.exec(line);
    if (made && created.size<64) created.add(made[1]);
    if (/(?:^|&&)\s*(?:\$\s*)?cd\s+\S+|^\s*(?:\$\s*)?npm (?:init|create) \S+/.test(line)) foreign=true;
    if (foreign || (example && python && /\bpython3?\s+[\w.-]+\.py\b/.test(line))) return '';
    if(!line.includes('python'))return line;
    return line.replace(/\bpython3?\s+([\w.-]+\.py)\b/g,(call,name)=>created.has(name)?'':call);
  }).join('\n');
}

function recursive(name,body) {
  let child=false;
  for (const part of body.split(/&&|[;\n]/)) {
    if (/^\s*(?:cd|pushd)\s+/.test(part)) child=true;
    if (child || /(?:^|\s)(?:--workspaces?|--filter|-w|-C|--prefix)(?:[=\s]|$)/.test(part)) continue;
    const call=/^\s*(?:\w+=\S+\s+)*(?:npm|yarn|pnpm|bun)\s+(?:run(?:-script)?\s+([\w:.-]+)|(test|start))(?=\s|$)/.exec(part);
    if (call && (call[1]||call[2])===name) return true;
  }
  return false;
}

function workspace(pkg, {read,listDir,matchesTarget}) {
  const yaml=read('pnpm-workspace.yaml');
  const patterns=Array.isArray(pkg?.workspaces)?pkg.workspaces:pkg?.workspaces?.packages;
  const specs=Array.isArray(patterns)?patterns:[];
  const members=new Map();
  let incomplete=false, budget=256;
  function expand(parts,prefix='') {
    if (--budget<0) { incomplete=true;return; }
    if (!parts.length) {
      if (!matchesTarget(prefix+'package.json')) {incomplete=true;return;}
      try {
        const child=JSON.parse(read(prefix+'package.json'));
        if (!child || typeof child!=='object' || Array.isArray(child)) throw Error();
        members.set(prefix,{prefix,child});
      } catch { incomplete=true; }
      return;
    }
    const [part,...rest]=parts;
    if (part==='*' && listDir) {
      for (const dir of listDir(prefix.slice(0,-1)||'.').sort()) {
        if (budget<=0) {incomplete=true;break;}
        if (!rest.length && !matchesTarget(prefix+dir+'/package.json')) continue;
        if (/^[\w@-][\w@.-]*$/.test(dir) && dir!=='node_modules' && matchesTarget(prefix+dir+'/'))
          expand(rest,prefix+dir+'/');
      }
    } else if (/^[\w@-][\w@.-]*$/.test(part) && part!=='node_modules') expand(rest,prefix+part+'/');
    else incomplete=true;
  }
  const lines=yaml.match(/^packages:[ \t]*(?:\r?\n[ \t]+[^\n]*)+/m)?.[0]||'';
  const pnpm=Array.from(lines.matchAll(/^\s*-\s*['"]?([^'"\s#]+)/gm),m=>m[1]);
  const hasPackages=/^packages\s*:/m.test(yaml);
  if ((hasPackages && !pnpm.length) || specs.length+pnpm.length>64) incomplete=true;
  for (const item of [...specs,...pnpm].slice(0,64)) {
    if (typeof item!=='string' || item.length>200) { incomplete=true;continue; }
    expand(item.replace(/^\.\//,'').replace(/\/$/,'').split('/'));
  }
  function lookup(name,selector) {
    const found=[...members.values()].filter(({prefix,child})=>!selector || child.name===selector || prefix===selector.replace(/^\.\//,'')+'/');
    if (!found.length || incomplete || (selector && found.length!==1)) return undefined;
    const matches=found.filter(({child})=>Object.hasOwn(child.scripts||{},name));
    if (!matches.length) return selector?'Check the selected workspace script.':undefined;
    if (!selector) return undefined; // an unqualified reference is ambiguous
    const {prefix,child}=matches[0];
    return require('./script-evidence')(child.scripts,f=>matchesTarget(prefix+f))(name);
  }
  return {lookup,count:members.size,incomplete,hasPackages};
}
module.exports={guide,recursive,workspace};
