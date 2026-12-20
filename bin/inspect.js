'use strict';
const path=require('path').posix;
const {lines}=require('./policy');
const record=v=>v && typeof v==='object' && !Array.isArray(v);
const values={
 root:/^(true|false)$/,indent_style:/^(tab|space)$/,indent_size:/^(tab|[1-9]\d*)$/,
 tab_width:/^[1-9]\d*$/,end_of_line:/^(lf|crlf|cr)$/,charset:/^(latin1|utf-8(-bom)?|utf-16[bl]e)$/,
 trim_trailing_whitespace:/^(true|false)$/,insert_final_newline:/^(true|false)$/,
 max_line_length:/^(off|[1-9]\d*)$/
};
module.exports=function inspect({fileSize,entries,read,exists,matchesTarget,rules,readme,prTemplate,listDir}){
 const result=[];
 function add(id,file,line,cause,fix,identity){
   if(result.length<500){
     const issue={id,file,line,cause,fix};
     if(identity!==undefined)Object.defineProperty(issue,'identity',{value:identity});
     result.push(issue);
   }
   else if(result.length===500)result.push({id:'limit',file:null,line:null,cause:'Diagnostic limit reached.',fix:'Resolve findings and scan again.'});
 }
 for(const file of ['tsconfig.json','jsconfig.json'])if(exists(file))require('./ts-review')(file,read(file),add);
 const editor='.editorconfig';
 if(exists(editor)){
   let section=false,seen=new Set();
   const text=read(editor);
   if(!text.trim())add('editor-empty',editor,null,'Empty or unreadable configuration.','Check file size and contents.');
   text.split(/\r?\n/).forEach((raw,i)=>{
     const l=raw.trim().toLowerCase();
     if(!l || /^[#;]/.test(l))return;
     if(/^\[.*\S.*\]$/.test(l)){section=true;seen.clear();return;}
     const m=/^([\w.-]+)\s*=\s*(.+)$/.exec(l);
     if(!m)return add('editor-syntax',editor,i+1,'Expected a section or property.','Use [*] or key = value.');
     const [,k,v]=m;
     if(section===(k==='root'))add('editor-scope',editor,i+1,'Property in the wrong scope.','Put root before sections and styles under a glob.');
     if(seen.has(k))add('editor-duplicate',editor,i+1,'Duplicate property in one section.','Keep one value.');
     seen.add(k);
     if(Object.hasOwn(values,k) && !(v==='unset' && section) && !values[k].test(v))
       add('editor-value',editor,i+1,'Invalid value for '+k+'.','Use a supported EditorConfig value.');
   });
 }
 for(const file of new Set([...rules,readme,prTemplate,'llms.txt'].filter(f=>f && !f.endsWith('/') && !/\.(?:rst|adoc|asciidoc)$/i.test(f) && exists(f)))){
   const text=read(file),llms=file==='llms.txt';
   if(llms && !text.trim()){add('llms-empty',file,null,'Resource list is empty or unreadable.','Review contents and file size.');continue;}
   let title=false,links=0;
   const fence=lines(text,(l,n)=>{
     if(!llms && !l.includes('#') && !l.includes(']('))return;
     if(/^#\s+\S/.test(l)){
       if(llms && title)add('llms-duplicate',file,n,'Second document title.','Use ## for sections.');
       title=true;
     }
     if(/^ {0,3}#{1,6}[A-Za-z]/.test(l)) add('heading',file,n,'Missing space after heading marker.','Separate the heading with a space.');
     if(/^ {0,3}#{7,}\s/.test(l))add('heading-depth',file,n,'Heading exceeds six levels.','Use at most six # markers.');
     if(/\]\([^)]*$/.test(l) && !l.includes('\x60'))add('link-open',file,n,'Possible unclosed Markdown link.','Check the closing parenthesis.');
     if(llms){
       const link=/^\s*[-*+]\s+\[[^\]]+\]\(([^)]+)\)/.exec(l);
       if(!link){
         if(/^\s*[-*+]\s+\[/.test(l))add('llms-link',file,n,'Malformed resource link.','Provide a label and a non-empty target.');
         return;
       }
       links++;
       const target=link[1].split(/[?#]/)[0];
       if(/^https?:\/\//i.test(target)){
         try{new URL(target);return;}catch{}
       }else try{
         const decoded=decodeURIComponent(target);
         if(decoded && !decoded.startsWith('/') && !/[:\\\0]/.test(decoded) && matchesTarget(path.normalize(decoded)))return;
       }catch{}
       add('llms-target',file,n,'Unverified link target.','Check the local path or provide an absolute HTTPS link.');
     }
   });
   if(fence)add('fence',file,fence.line,'Unclosed code fence.','Close with the same marker and length.');
   if(llms && !/^#\s+\S/.test(text.trim()))add('llms-title',file,1,'Missing opening title.','Start with # and the project name.');
   if(llms && !links)add('llms-links',file,null,'No linked resources found.','Consider a list of links under ## Docs.');
 }
 for(const file of ['.mcp.json','mcp.json','.cursor/mcp.json','.vscode/mcp.json','.windsurf/mcp.json','.kiro/settings/mcp.json']){
   if(!exists(file))continue;
   const text=read(file);
   let data;
   const vscode=file.startsWith('.vscode/');
   try{data=require('./config')(text,vscode?'servers':'mcpServers',vscode);}catch{
     add('mcp-json',file,null,'Configuration could not be parsed as JSON.','Check comments, size and JSON syntax locally.');continue;
   }
   const {map,locations,duplicates}=data;
   if(duplicates)add('mcp-duplicate',file,null,'Duplicate server names.','Use unique names so one definition does not hide another.');
   if(!record(map)){add('mcp-map',file,null,'Server map missing.','Use servers for VS Code or mcpServers elsewhere.');continue;}
   let remaining=512;
   for(const [name,v] of Object.entries(map)){
     if(--remaining<0){add('mcp-limit',file,null,'More than 512 entries.','Review remaining servers manually.');break;}
     const line=locations.get(name)??null;
     const issue=(id,cause,fix)=>add('mcp-'+id,file,line,cause,fix,name);
     if(!record(v)){issue('server','Invalid server entry.','Provide a server object.');continue;}
     require("./review").server(v,issue);
     if(file==='.kiro/settings/mcp.json'){
      if(typeof v.command==='string'&&/^[a-zA-Z0-9_.-]+\s+\S/.test(v.command))issue('command-args','Command may include arguments.','Keep the executable and args separate.');
      if(v.timeout!==undefined&&(!Number.isFinite(v.timeout)||v.timeout<=0))issue('timeout','Invalid timeout.','Provide a positive number.');
     }
     const url=v.url??v.serverUrl;
     const command=typeof v.command==='string' && v.command.trim().length>0;
     const hasURL=Object.hasOwn(v,'url') || Object.hasOwn(v,'serverUrl');
     const remote=typeof url==='string' && url.trim().length>0;
     if(command===remote || command!==Object.hasOwn(v,'command') || remote!==hasURL ||
        (Object.hasOwn(v,'url') && Object.hasOwn(v,'serverUrl')) ||
        (v.type==='stdio' && !command) || (['http','sse','streamable-http'].includes(v.type) && !remote))issue('transport','Ambiguous or missing transport.','Choose a command or a remote URL.');
     if(remote){
       try{const u=new URL(url);if(u.protocol!=='https:' || u.username || u.password || u.search)throw Error();}
       catch{issue('url','URL requires review.','Use HTTPS without embedded credentials or query values.');}
     }
     if(v.args!==undefined && (!Array.isArray(v.args)||v.args.some(a=>typeof a!=='string')))
       issue('args','Invalid argument list.','Pass an array of strings.');
     for(const m of [v.env,v.headers])if(m!==undefined){
       if(!record(m)||Object.values(m).some(x=>typeof x!=='string'))issue('values','Invalid environment or header map.','Use string values.');
       else {
         let literal=false,variable=false;
         for(const [k,x] of Object.entries(m)){
           if(!/token|secret|password|(?:^|[_-]|api|private|access)key$|auth/i.test(k)||!x||/^(?:Bearer )?\$\{[^}]+\}$/.test(x))continue;
           if(file==='.kiro/settings/mcp.json'&&/^(?:Bearer )?\$[a-zA-Z_][a-zA-Z_0-9]*$/.test(x))variable=true;
           else literal=true;
         }
         if(variable)issue('variable','Variable reference may not expand.','Use the supported ${NAME} syntax.');
         if(literal)issue('literal','Possible embedded credential.','Use a supported secret reference. Review locally.');
       }
     }
     if(result.length>=500)break;
   }
 }
 require("./review").project({read,exists,rules,readme},add);
 require("./plugin-review").scan({read,exists},add);
 require("./agent-config")({read,exists,listDir},add);
 require("./rule-docs")({read,exists,listDir},add);
 require("./client-review")({read,exists,listDir},add);
 require("./client-formats")({read,exists,listDir},add);
 require("./integration-review")({fileSize,entries,read,exists,listDir},add);
 require("./project-formats")({read,exists,listDir},add);
 require("./client-profiles")({read,exists,listDir},add);
 require("./tree-review")({read,exists,listDir,matchesTarget},add);
 if(exists('.cursor/hooks.json')||exists('.codex/hooks.json')||exists('.kiro/hooks')||(listDir&&listDir('.kiro/hooks').length))require('./hook-review')({read,exists,listDir},add);
 require('./scoped-review')({read,exists,listDir},add);
 return result;
};
