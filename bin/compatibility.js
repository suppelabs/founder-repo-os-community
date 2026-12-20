'use strict';
// Accept comments and trailing commas outside strings in OpenCode files only.
function parse(text){
 try{return JSON.parse(text);}catch{
  const parts=[];
  let quoted=false;
  for(let i=0;i<text.length;i++){
   const ch=text[i];
   if(quoted){
    parts.push(ch);
    if(ch==='\\'&&i+1<text.length)parts.push(text[++i]);
    else if(ch==='"')quoted=false;
   }else if(ch==='/'&&text[i+1]==='/'){
    while(i+1<text.length&&!/[\n\r]/.test(text[i+1]))i++;
    parts.push(' ');
   }else if(ch==='/'&&text[i+1]==='*'){
    const end=text.indexOf('*/',i+2);
    if(end<0)throw new SyntaxError('Unclosed comment');
    i=end+1;parts.push(' ');
   }else{
    if(ch==='"')quoted=true;
    if(ch==='}'||ch===']'){
     let j=parts.length-1;
     while(j>=0&&/[ \r\n\t]/.test(parts[j]))j--;
     if(parts[j]===','){
      let k=j-1;
      while(k>=0&&/[ \r\n\t]/.test(parts[k]))k--;
      if(k>=0&&!['[','{',',',':'].includes(parts[k]))parts[j]=' ';
     }
    }
    parts.push(ch);
   }
  }
  return JSON.parse(parts.join(''));
 }
}
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const arr=x=>Array.isArray(x)?x:[];
const str=x=>typeof x==='string'?x:'';
const values=x=>obj(x)?Object.values(x):[];
function unknown(c,keys){
 const allowed=new Set(keys.split(' '));
 return Object.keys(c).some(k=>!allowed.has(k)&&!k.startsWith('x-'));
}
function kiro(c,w){
 if(obj(c.hooks)&&['PreToolUse','PostToolUse'].some(k=>Object.hasOwn(c.hooks,k)))w('hook-case','Capitalized CLI hook key.','Check the hook format and casing.');
 if(arr(c.hooks).some(h=>h?.action?.type==='command'&&!str(h.action.command).trim()))w('hook-command','Command hook has no command.','Set an explicit command.');
 if(!c.name&&!c.prompt&&!c.tools&&Object.keys(c).length)w('artifact','File lacks an agent definition.','Move unrelated JSON outside the agents directory.');
 if(unknown(c,'$schema name description prompt tools allowedTools toolAliases resources hooks toolsSettings toolsConfig model mcpServers includeMcpJson useLegacyMcpJson keyboardShortcut welcomeMessage permissions nativeTools agents version'))w('field','Unrecognized agent field.','Check field names against the installed Kiro version.');
 if(['sonnet','opus','haiku'].includes(c.model))w('model','Short model alias may be unavailable.','Choose an ID from the Kiro model list.');
 if(c.toolsSettings&&c.allowedTools&&!c.permissions)w('legacy','Legacy trust settings.','Review migration to permission rules before changing CLI versions.');
 const names=new Set(arr(c.tools).filter(t=>str(t)).map(t=>t.toLowerCase())),exact=new Set(arr(c.tools));
 if(arr(c.allowedTools).some(x=>/^mcp__/.test(str(x))||(!exact.has(x)&&names.has(str(x).toLowerCase()))))w('tool-name','Mismatch in tool naming syntax or capitalization.','Use exact tool identifiers and @server/tool syntax.');
 for(const h of values(c.hooks))if(arr(h).some(v=>['read_file','write_file','execute_command'].includes(v?.matcher)))w('matcher','Matcher uses a different tool naming convention.','Verify the effective Kiro tool identifier.');
}
function servers(c,w){
 for(const s of values(c.mcpServers)){
  if(!obj(s))continue;
  if(s.oauth?.clientSecret&&!s.oauth.clientId)w('oauth','Client secret without a client ID.','Verify the OAuth registration.');
  if(unknown(s,'command args env url headers disabled autoApprove timeout timeoutMs transport type oauth description enabled tools disabledTools includeTools excludeTools startupTimeout trust'))w('field','Unrecognized MCP server property.','Check server field names, especially env and args.');
 }
}
function protocol(c,w){
 if(c.method==='initialize'&&/^20\d\d-\d\d-\d\d$/.test(str(c.params?.protocolVersion))&&c.params.protocolVersion<'2025-11-25')w('version','Older protocol requested.','Check negotiation with the supported server versions.');
 if(obj(c.capabilities)&&Object.hasOwn(c.capabilities,'logging'))w('logging','Older logging capability declared.','Check logging support against the negotiated MCP revision.');
 if(obj(c.capabilities)&&unknown(c.capabilities,'tools resources prompts logging experimental completions tasks sampling elicitation roots extensions'))w('capability','Unrecognized protocol capability.','Verify client support for custom capabilities.');
 if(obj(c.mcpServers)&&Object.keys(c.mcpServers).some(k=>['workspace','claude-in-chrome','computer-use','Claude Preview','Claude Browser'].includes(k)))w('workspace','Claude Code reserves this server name.','Rename the server and update its references.');
 for(const s of values(c.mcpServers)){
  if([s?.command,...arr(s?.args)].some(x=>str(x).includes('${CLAUDE_PROJECT_DIR}')))w('dir','Project directory expanded before server startup.','Supply a fallback such as ${CLAUDE_PROJECT_DIR:-.}.');
  if(values(s?.headers).some(x=>/\$\{ANTHROPIC_(?:AUTH_TOKEN|API_KEY)\}/.test(str(x))))w('header','Remote server references the model provider credential.','Use a separate credential for this endpoint.');
 }
}
function oc(c,w){
 if(unknown(c,'$schema theme model small_model provider providers enabled_providers disabled_providers agent agents mode default_agent username share autoshare autoupdate update plugin plugins command commands formatter lsp instructions subagent_depth tools permission permissions policies mcp experimental keybinds tui server watcher snapshot compaction enterprise layout logLevel reference references skills shell'))w('field','Unrecognized OpenCode setting.','Verify the spelling and client version.');
 if(str(c.default_agent)&&!['build','plan','general','explore'].includes(c.default_agent)&&!Object.hasOwn(c.agent||{},c.default_agent)&&!Object.hasOwn(c.agents||{},c.default_agent))w('default','Default agent is not defined in this file.','Verify its external definition or use a built-in agent.');
 if(Array.isArray(c.permissions)&&c.logLevel!==undefined)w('legacy-log','Mixed configuration generations.','Verify logging support with the new permissions format.');
 if(obj(c.permission))for(const k of Object.keys(c.permission)){
  if(k.length>24)continue;
  for(let i=1;i<k.length;i++){
   const swapped=k.slice(0,i-1)+k[i]+k[i-1]+k.slice(i+1);
   if(k!==swapped&&['read','edit','glob','grep','bash','task','webfetch','external_directory'].includes(swapped))w('typo','Possible transposed letters in a permission.','Verify the tool name before relying on this rule.');
  }
 }
}
function gemini(c,w){
 if(c.hooks?.PreToolUse||c.hooks?.PostToolUse||Array.isArray(c.hooksConfig?.BeforeTool))w('events','Unexpected hook event or storage location.','Check BeforeTool and AfterTool in hooks.');
 if(c.ui?.accessibility?.enableLoadingPhrases!==undefined||c.experimental?.topicUpdateNarration!==undefined)w('legacy','Older Gemini preference detected.','Check ui.loadingPhrases and general.topicUpdateNarration.');
}
module.exports={parse,kiro,servers,protocol,oc,gemini};
