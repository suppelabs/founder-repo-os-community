'use strict';
// Static, local checks. Never resolve a component, evaluate a hook or print values.
const record=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.trim()!=='';
const slug=v=>text(v)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
function manifest(m,warn){
 if(!text(m.name))warn('name','Missing plugin name.','Provide a nonempty name.');
 else if(!slug(m.name))warn('style','Plugin name is not in kebab-case.','Consider a lowercase hyphenated name.');
 if(m.version!==undefined&&(!text(m.version)||!/^\d+\.\d+\.\d+(?:-[\w.-]+)?(?:\+[\w.-]+)?$/.test(m.version)))
  warn('version','Unexpected version format.','Use a full version such as 1.0.0.');
 if(m.author!==undefined&&(!record(m.author)||!text(m.author.name)))
  warn('author','Missing author name.','Use an author object with a name.');
 if(m.homepage!==undefined&&(!text(m.homepage)||!/^https?:\/\/[^\s/?#]+(?:[/?#]\S*)?$/i.test(m.homepage)))
  warn('homepage','Homepage is not an absolute web address.','Provide an HTTP or HTTPS address.');
 for(const key of ['commands','agents','skills','outputStyles']){
  for(const path of [].concat(m[key]??[])){
   if(!text(path)||(key==='skills'&&path==='.'))continue;
   if(/^(?:\.\/)?\.claude-plugin(?:\/|$)/.test(path))warn('layout','Components placed inside the manifest folder.','Keep components outside .claude-plugin.');
   else if(!path.startsWith('./')||path.split(/[\\/]/).includes('..'))warn('path','Unexpected component path.','Use a path under the plugin root starting with ./');
  }
 }
 if(record(m.userConfig))for(const [k,v] of Object.entries(m.userConfig)){
  if(!/^[a-zA-Z0-9_-]+$/.test(k))warn('config-key','Unexpected input identifier.','Use letters, numbers, underscores or hyphens.');
  if(record(v)&&Object.hasOwn(v,'secret'))warn('config-secret','Unrecognized secret flag.','Check the sensitive field before storing inputs.');
 }
 if(Array.isArray(m.channels)&&m.channels.some(x=>!text(x?.server)))
  warn('channel','Channel has no server reference.','Check the server for each channel.');
}
function marketplace(m,warn){
 if(!text(m.name)||!text(m.owner?.name)||!Array.isArray(m.plugins))
  warn('required','Incomplete marketplace metadata.','Check name, owner.name and plugins.');
 if(!Array.isArray(m.plugins))return;
 const names=new Set();
 for(const entry of m.plugins){
  if(!record(entry)||!text(entry.name)){warn('entry','Invalid plugin entry.','Provide an object with a name and source.');continue;}
  if(names.has(entry.name))warn('duplicate','Repeated plugin name.','Give each plugin a unique name.');
  names.add(entry.name);
  if(!text(entry.source)&&!text(entry.source?.source))warn('source','Missing plugin source.','Specify a local path or source object.');
 }
}
function settings(c,report){ const warn=(code,msg,fix)=>report('claude-'+code,msg,fix);
 // Static SchemaStore claude-code-settings snapshot SHA256 1fb7d5722628b31c608ca5c2f86a43ffb092cfee32a9b873bfa780c6e0b8693d.
 const boolean=[
  'agentPushNotifEnabled allowAllClaudeAiMcps allowManagedHooksOnly allowManagedMcpServersOnly',
  'allowManagedPermissionRulesOnly alwaysThinkingEnabled autoCompactEnabled autoConnectIde',
  'autoInstallIdeExtension autoMemoryEnabled autoScrollEnabled awaySummaryEnabled',
  'axScreenReader channelsEnabled disableAgentView disableAllHooks disableArtifact',
  'disableBrowserExternalNavigation disableBundledSkills disableClaudeAiConnectors',
  'disableMobileSimulatorTools disableRemoteControl disableSideloadFlags',
  'disableSkillShellExecution disableWorkflows emojiCompletionEnabled',
  'enableAllProjectMcpServers enableArtifact enforceAvailableModels externalEditorContext',
  'fastMode fastModePerSessionOptIn fileCheckpointingEnabled forceRemoteSettingsRefresh',
  'includeCoAuthoredBy includeGitInstructions inputNeededNotifEnabled',
  'permissionExplainerEnabled prefersReducedMotion remoteControlAtStartup',
  'requireCoworkFullVmSandbox respectGitignore respondToBashCommands',
  'showClearContextOnPlanAccept showThinkingSummaries showTurnDuration',
  'skipDangerousModePermissionPrompt skipWebFetchPreflight spinnerTipsEnabled',
  'syntaxHighlightingDisabled terminalProgressBarEnabled useAutoModeDuringPlan verbose',
  'voiceEnabled wheelScrollAccelerationEnabled workflowKeywordTriggerEnabled',
  'wslInheritsWindowsSettings',
 ].join(' ');
 for(const key of boolean.split(' '))if(Object.hasOwn(c,key)&&typeof c[key]!=='boolean')
  warn(key,'Unexpected '+key+' type.','Use true or false without quotes.');
 for(const [key,allowed] of Object.entries({
  askUserQuestionTimeout:'60s 5m 10m never',
  autoUpdatesChannel:'stable latest',
  browserExternalPageTools:'disabled',
  defaultShell:'bash powershell',
  diffTool:'auto terminal',
  disableAutoMode:'disable',
  disableDeepLinkRegistration:'disable',
  editorMode:'normal vim',
  effortLevel:'low medium high xhigh',
  forceLoginMethod:'claudeai console gateway',
  parentSettingsBehavior:'first-wins merge',
  preferredNotifChannel:'auto terminal_bell iterm2 iterm2_with_bell kitty ghostty notifications_disabled',
  teammateMode:'auto in-process tmux iterm2',
  tui:'fullscreen default',
  viewMode:'default verbose focus',
  workflowSizeGuideline:'unrestricted small medium large',
 }))
  if(Object.hasOwn(c,key)&&!allowed.split(' ').includes(c[key]))warn(key,'Unexpected '+key+' option.','Supported values include '+allowed.split(' ').join(', ')+'.');
 if(c.attribution?.sessionUrl!==undefined&&typeof c.attribution.sessionUrl!=='boolean')warn('session-url','Invalid session URL toggle.','Use true or false.');
 if(c.worktree?.baseRef!==undefined&&!['fresh','head'].includes(c.worktree.baseRef))warn('base-ref','Unrecognized worktree base.','Choose fresh or head.');
 const tips=c.spinnerTipsOverride;
 if(tips!==undefined&&(!Array.isArray(tips?.tips)||!tips.tips.every(text)||(tips.excludeDefault!==undefined&&typeof tips.excludeDefault!=='boolean')))
  warn('tips','Invalid spinner tips.','Supply a tips array of strings and an optional boolean excludeDefault.');
 if(c.sandbox?.credentials!==undefined&&!record(c.sandbox.credentials))warn('credentials','Unexpected credential policy type.','Review sandbox.credentials as a configuration object.');
}
function scan({read,exists},add){
 for(const [file,prefix,check] of [['.claude-plugin/plugin.json','plugin',manifest],['.claude-plugin/marketplace.json','marketplace',marketplace]]){
  if(!exists(file))continue;
  const warn=(code,msg,fix)=>add(prefix+'-'+code,file,null,msg,fix);
  let value;
  try{value=JSON.parse(read(file));}catch{warn('json','Cannot read the manifest.','Check JSON syntax and file size.');continue;}
  if(!record(value))warn('object','Invalid manifest root.','Use a JSON object.');
  else check(value,warn);
 }
}
module.exports={scan,settings};
