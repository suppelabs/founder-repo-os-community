'use strict';
const vscode=require('vscode');
const {diagnostics,location}=require('./bin/live');
exports.activate=context=>{
 const collection=vscode.languages.createDiagnosticCollection('Founder Repo Check');
 let refresh,timer,revision=0,disk=new Map(),enabled=false;
 async function scan(){
  if(!vscode.workspace.isTrusted){void vscode.window.showWarningMessage('Workspace review requires a trusted local folder.');return 0;}
  const roots=(vscode.workspace.workspaceFolders||[]).filter(f=>f.uri.scheme==='file').map(f=>f.uri.fsPath);
  if(!roots.length){void vscode.window.showWarningMessage('Open a local folder to review it.');return 0;}
  enabled=true;
  const token=++revision;
  const {files,skipped}=await require('./workspace').collect(roots,()=>token!==revision);
  if(token!==revision)return;
  disk=new Map([...files].map(([file,text])=>[vscode.Uri.file(file).toString(),text]));
  update();
  if(skipped)vscode.window.showWarningMessage('Partial review. Some files were inaccessible or exceeded review limits.');
  return disk.size;
 }
 function changed(){
  if(!enabled)return;
  revision++;
  clearTimeout(timer);
  timer=setTimeout(scan,350);
 }
 const watcher=vscode.workspace.createFileSystemWatcher('**/{AGENTS.md,CLAUDE.md,GEMINI.md,AI_AGENT_RULES.md,README.md,package.json}');
 function update(){
  const docs=new Map(disk);
  for(const d of vscode.workspace.textDocuments){
   if(!location(d.uri.toString()))continue;
   docs.delete(d.uri.toString());
   if(d.lineCount>20000||docs.size>=576)continue;
   const text=d.getText();
   if(text.length<=262144)docs.set(d.uri.toString(),text);
  }
  collection.clear();
  for(const [uri,items] of diagnostics(docs)){
   collection.set(vscode.Uri.parse(uri),items.map(i=>{
    const {start,end}=i.range;
    const d=new vscode.Diagnostic(new vscode.Range(start.line,0,end.line,end.character),i.message,vscode.DiagnosticSeverity.Warning);
    d.source=i.source;d.code=i.code;return d;
   }));
  }
 }
 function schedule(){clearTimeout(refresh);refresh=setTimeout(update,180);}
 context.subscriptions.push(collection,watcher,{dispose(){revision++;clearTimeout(timer);clearTimeout(refresh);}},
  watcher.onDidCreate(changed),watcher.onDidDelete(changed),watcher.onDidChange(changed),
  vscode.workspace.onDidChangeWorkspaceFolders(()=>{disk.clear();update();changed();}),
  vscode.commands.registerCommand('frc.workspace',scan),
  ...['onDidOpenTextDocument','onDidChangeTextDocument','onDidCloseTextDocument'].map(k=>vscode.workspace[k](schedule)),
  vscode.commands.registerCommand('frc.refresh',update));
 update();
};
