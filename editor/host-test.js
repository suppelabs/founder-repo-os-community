'use strict';
// Run only in a dedicated extension test profile with the specified fixtures.
const vscode=require('vscode'),assert=require('node:assert/strict');
exports.run=async function(){
 const root=vscode.workspace.workspaceFolders[0].uri;
 const uri=f=>vscode.Uri.joinPath(root,f);
 const ext=vscode.extensions.getExtension('suppelabs.founder-repo-check');
 await ext.activate();console.log('TEST_HOST_TRUST',vscode.workspace.isTrusted);
 assert.equal(await vscode.commands.executeCommand('frc.workspace'),5);
 await new Promise(r=>setTimeout(r,700));
 const nested=uri('app/AGENTS.md');
 assert(!vscode.workspace.textDocuments.some(d=>d.uri.toString()===nested.toString()));
 assert(vscode.languages.getDiagnostics(nested).some(d=>d.source==='Founder Repo Check'&&d.code==='agent-commands'));
 console.log('FRC_CLOSED_OK');
 const docs=[];
 for(const file of ['package.json','AGENTS.md','CLAUDE.md'])docs.push(await vscode.workspace.openTextDocument(uri(file)));
 assert.equal(docs[1].getText(),'Never push to main.\nRun npm run --silent missing\n');
 const errors=()=>vscode.languages.getDiagnostics(docs[1].uri).filter(d=>d.source==='Founder Repo Check');
 await vscode.commands.executeCommand('frc.refresh');
 await new Promise(r=>setTimeout(r,500));
 assert.deepEqual(errors().map(d=>d.range.start.line).sort(),[0,1]);
 const edit=new vscode.WorkspaceEdit();
 edit.replace(docs[1].uri,new vscode.Range(0,0,2,0),'Always push to main.\nRun npm run --silent qa\n');
 assert(await vscode.workspace.applyEdit(edit));
 await new Promise(r=>setTimeout(r,750));
 assert.equal(errors().length,0);
 console.log('FRC_HOST_OK: two warnings cleared after unsaved change');
};
