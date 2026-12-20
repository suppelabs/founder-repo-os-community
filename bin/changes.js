'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const hash = text => crypto.createHash('sha256').update(text).digest('hex');
const source = 'AI_AGENT_RULES.md';
const targets = require('./adapters');
const open = '<!-- frc:share -->', close = '<!-- /frc:share -->';
const stop = () => { throw Error('Unsafe or changed path, content or markers. Review manually.'); };

function snapshot(root,name) {
  let file=root;
  for (const part of name.split('/')) {
    file=path.join(file,part);
    const stat=fs.lstatSync(file,{throwIfNoEntry:false});
    if (!stat) return null;
    if (stat.isSymbolicLink() || (file!==path.join(root,name) && !stat.isDirectory())) stop();
    if (file===path.join(root,name)) {
      if (!stat.isFile() || stat.nlink!==1 || stat.size>500000) stop();
      const bytes=fs.readFileSync(file), text=bytes.toString('utf8');
      if (!bytes.equals(Buffer.from(text)) || text.includes('\0')) stop();
      return {text,mode:stat.mode & 0o777};
    }
  }
}

function extract(text) {
  const tokens=text.split(/\r?\n/);
  const a=tokens.indexOf(open), b=tokens.indexOf(close);
  if (a<0 || b<=a || (text.match(/frc:share/g)||[]).length!==2) stop();
  const body=tokens.slice(a+1,b).join('\n').trim();
  if (!body || body.length>8192 || /frc:|[\x00-\x09\x0b-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(body)) stop();
  return body;
}

function managed(text,body,cursor) {
  const eol=text.includes('\r\n')?'\r\n':'\n';
  const next=['<!-- frc:managed '+hash(body)+' -->',body,'<!-- /frc:managed -->'].join('\n').replace(/\n/g,eol);
  const match=/^<!-- frc:managed ([0-9a-f]{64}) -->\r?\n([\s\S]*?)\r?\n<!-- \/frc:managed -->\r?$/m.exec(text);
  if ((text.match(/frc:managed/g)||[]).length!==(match?2:0)) stop();
  if (match) {
    if (hash(match[2].replace(/\r\n/g,'\n'))!==match[1]) stop();
    const old=match[0].replace(/\r$/,'');
    return [old,next,text.replace(old,()=>next)];
  }
  const prefix=cursor && !text?'---\nalwaysApply: true\n---\n':'';
  const append=prefix+(text && !text.endsWith('\n')?eol:'')+next+eol;
  return ['',append,text+append];
}

function plan(root,mode,tools) {
  const inputs={}, edits=[];
  function read(name) {
    inputs[name]=snapshot(root,name);
    return inputs[name]?.text || '';
  }
  function change(name,old,add,after) {
    if (after===inputs[name]?.text) return;
    if (Buffer.byteLength(after)>500000) stop();
    edits.push({name,old,add,after});
  }
  const central=read(source);
  if (mode.startsWith('import=')) {
    const key=mode.slice(7);
    if(!Object.hasOwn(targets,key)) stop();
    let text=read(targets[key]).replace(/\r\n/g,'\n').trim();
    if(text.startsWith('---\n')){
      const end=text.indexOf('\n---\n',4);
      if(end<0) stop();
      text=text.slice(end+5).trim();
    }
    // Never silently promote tool-specific material to all tools.
    if(!text || text.includes('frc:') || /(?:private key|password|token|secret|api[_-]?key)\s*[:=]|-----BEGIN |gh[pousr]_|sk-[A-Za-z0-9]{12}/i.test(text)) stop();
    const block=[open,text,close].join('\n');
    extract(block);
    if(central.includes('frc:share')){
      if(extract(central)!==text) stop();
    } else {
      const addition=(central && !central.endsWith('\n')?'\n':'')+block+'\n';
      change(source,'',addition,central+addition);
    }
  } else if (mode==='sync') {
    const body=extract(central);
    for (const tool of tools) {
      const file=targets[tool];
      const current=read(file);
      if (/^(?:<{7} |>{7} )/m.test(current)&&/^={7}\s*$/m.test(current)) stop();
      change(file,...managed(current,body,tool==='cursor'));
    }
  } else {
    function append(name,text,lines) {
      if (!lines.length) return;
      const nl=text.includes('\r\n')?'\r\n':'\n';
      const addition=(text && !text.endsWith('\n')?nl:'')+lines.join(nl)+nl;
      change(name,'',addition,text+addition);
    }
    if (!central.includes('frc:share')) append(source,central,[open,
      '- Never push directly to main. Use a feature branch and request human review.',
      '- Run relevant tests and report failures. Never expose secrets.',close]);
    else extract(central);
    // Never compete with a custom template directory or choose among templates.
    const templates=[];
    for (const dir of ['.github','docs','']) {
      const prefix=dir?dir+'/':'';
      const base=path.join(root,dir);
      const stat=fs.lstatSync(base,{throwIfNoEntry:false});
      if (!stat) continue;
      if (!stat.isDirectory() || stat.isSymbolicLink()) stop();
      for (const f of fs.readdirSync(base)) {
        if (/^pull_request_template(?:\.md)?$/i.test(f)) templates.push(prefix+f);
      }
    }
    if (!templates.length || (templates.length===1 && templates[0].endsWith('.md'))) {
      const file=templates[0] || '.github/pull_request_template.md';
      const text=read(file);
      const asks=[
        [/\b(why|reason|purpose|motivation)\b/i,'Why is this change needed?'],
        [/\b(scope|unrelated|files changed)\b/i,'What is in scope and what stays unchanged?'],
        [/\b(tests?|verification|verified)\b/i,'Which tests ran and what were the results?'],
        [/\b(risks?|security|sensitive|secrets?)\b/i,'Which risks and sensitive changes should reviewers check?']
      ];
      if (!/\b(rollback|roll back|revert|back out)\b/i.test(text))
        asks.push([/\brollback\b/i,'How can reviewers roll back this change if it fails?']);
      append(file,text,asks.filter(([pattern])=>!pattern.test(text)).map(([,line])=>'- '+line));
    }
    const candidates=['docs/REVIEW_CHECKLIST.md','REVIEW_CHECKLIST.md','.github/REVIEW_CHECKLIST.md'];
    candidates.forEach(read);
    const checklist=candidates.find(p=>inputs[p]) || candidates[0];
    const review=inputs[checklist]?.text || '';
    const prompts=[[/\btests?\b/i,'Record test commands, results and any untested paths.'],
      [/\bsecrets?\b/i,'Inspect the diff for secrets before sharing.'],
      [/\bscope\b/i,'Confirm scope and note risks for the reviewer.'],
      [/\b(rollback|revert)\b/i,'Describe the rollback plan or explain why none is needed.'],
      [/\b(dependency|dependencies)\b/i,'Review dependency and lockfile changes.'],
      [/\b(privacy|personal data)\b/i,'Review privacy impact and handling of personal data.']];
    const present=names=>names.some(name=>snapshot(root,name)!==null);
    if(present(['.mcp.json','mcp.json','.vscode/mcp.json','.cursor/mcp.json','.windsurf/mcp.json']))
      prompts.push([/MCP server/i,'Review MCP server permissions, pinned versions and host access.']);
    if(present(['.claude/settings.json']))
      prompts.push([/Claude permissions/i,'Check Claude permissions for broad approvals and policy conflicts.']);
    if(present(['mix.exs','pubspec.yaml','build.zig','build.gradle.kts','CMakeLists.txt','deno.json']))
      prompts.push([/test entry point/i,'Verify the test entry point against the build manifest.']);
    append(checklist,review,prompts.filter(([re])=>!re.test(review)).map(([,s])=>'- [ ] '+s));
  }
  return {edits,inputs,digest:hash(JSON.stringify([root,mode,tools,inputs,edits]))};
}

module.exports=function changes(mode,args,tools) {
  const paths=args.filter(a=>!a.startsWith('-'));
  if (paths.length>1 || args.filter(a=>a==='--'+mode).length!==1 ||
      args.some(a=>a.startsWith('-') && a!=='--'+mode && !/^--confirm=[a-f0-9]{64}$/.test(a) &&
        !(mode==='sync' && a.startsWith('--tools=')))) stop();
  const root=fs.realpathSync(paths[0] || '.');
  if (!fs.statSync(root).isDirectory()) stop();
  const approval=args.filter(a=>a.startsWith('--confirm='));
  if(mode.startsWith('restore='))return require('./recovery').restore(root,mode.slice(8),approval,snapshot);
  const {edits,inputs,digest}=plan(root,mode,tools);
  if (!approval.length) {
    if (!edits.length) return console.log('No changes needed.');
    for (const {name,old,add} of edits) {
      console.log((old?'Replace managed block in ':inputs[name]?'Append to ':'Create ')+name);
      for (const [prefix,lines] of [['-',old],['+',add]]) if (lines)
        for (const line of lines.split(/\r?\n/)) console.log(prefix+JSON.stringify(line));
    }
    return console.log('Review locally. Repeat the same command with --confirm='+digest);
  }
  if (!edits.length || approval.length!==1 || approval[0]!=='--confirm='+digest) stop();
  require('./recovery').save(root,edits.map(({name,after})=>({name,before:inputs[name],after})));
  const staged=[];
  try {
    for (const {name,after} of edits) {
      const file=path.join(root,name);
      fs.mkdirSync(path.dirname(file),{recursive:true});
      const tmp=file+'.frc-'+crypto.randomUUID();
      const fd=fs.openSync(tmp,'wx',0o600);
      staged.push({tmp,name,file});
      try {
        fs.writeFileSync(fd,after);
        if (inputs[name]) fs.fchmodSync(fd,inputs[name].mode);
      } finally { fs.closeSync(fd); }
    }
    if (plan(root,mode,tools).digest!==digest) stop();
    for (const item of staged) {
      const {tmp,file,name}=item;
      if (JSON.stringify(snapshot(root,name))!==JSON.stringify(inputs[name])) stop();
      if (inputs[name]) { fs.renameSync(tmp,file); item.tmp=null; }
      else fs.linkSync(tmp,file);
      console.log('Updated '+name);
    }
  } finally {
    for (const {tmp} of staged) if (tmp) fs.rmSync(tmp,{force:true});
  }
};
