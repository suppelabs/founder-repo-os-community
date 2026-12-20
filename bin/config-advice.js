'use strict';
// Static compatibility hints, never interpolate values or run hooks.
const str=x=>typeof x==='string'?x:'';
const arr=x=>Array.isArray(x)?x:[];
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const entries=x=>obj(x)?Object.entries(x):[];
function hooks(c,w,exists){
 for(const [event,list] of entries(c.hooks))for(const group of arr(list)){
  const matcher=str(group?.matcher);
  if(!matcher&&['PreToolUse','PostToolUse'].includes(event))w('all-tools','No tool filter.','Add a matcher if the hook is tool-specific.');
  if(event==='PermissionRequest'&&['','.*','*'].includes(matcher))w('all-permissions','Hook intercepts all permission requests.','Review the approval scope.');
  if(/^mcp__[\w-]+$/.test(matcher)&&matcher.split('__').length===2)w('server','Incomplete MCP tool matcher.','Specify the tool suffix.');
  if(event==='Notification'&&/^[a-z_]+$/.test(matcher)&&!['agent_completed','permission_prompt','idle_prompt','auth_success','elicitation_dialog'].includes(matcher))w('notification','Unrecognized notification filter.','Check supported notification types.');
  for(const h of arr(group?.hooks)){
   if(!obj(h))continue;
   if(event==='SessionStart'&&h.type==='prompt')w('session','Prompt hook at session startup.','Check supported hook types for SessionStart.');
   if(h.type==='webhook')w('http','Unrecognized webhook type.','Use http for HTTP callbacks.');
   if(h.onFailure==='deny')w('failure','Unrecognized failure behavior.','Check how the hook blocks on failure.');
   if(h.type!=='command')continue;
   const cmd=str(h.command).trim();
   if(/^\.\/[\w.-]+(?:\/[\w.-]+)*\.(?:sh|js|py|ps1)$/.test(cmd)&&!cmd.includes('/../')&&!exists(cmd.slice(2)))w('script','Referenced script unavailable from repository root.','Check the working directory and path.');
   if(/\brm\s+-[a-z]*r[a-z]*\s+\/(?:\s|$)/i.test(cmd))w('destructive','Recursive removal targets the filesystem root.','Remove the command before using this hook.');
   if(Array.isArray(h.args)&&/^\w+\s+\S/.test(cmd))w('exec','Arguments embedded in executable name.','Move arguments to the args list.');
   if(!h.args&&/^\$\{CLAUDE_(?:PROJECT_DIR|PLUGIN_ROOT)\}\//.test(cmd))w('quote','Unquoted shell path expansion.','Quote expanded paths containing spaces.');
   if(h.shell==='powershell'&&/\$CLAUDE_\w+/.test(cmd))w('powershell','Environment variable uses shell syntax.','Use the PowerShell env: prefix.');
   if(/\$\{CLAUDE_PLUGIN_ROOT\}["']?\/\.\.\//.test(cmd))w('outside','Hook reaches above the plugin directory.','Package the dependency inside the plugin.');
  }
 }
}
function settings(c,w,exists){
 hooks(c,w,exists);
 const credentials=c.sandbox?.credentials;
 if(credentials?.allowPlaintextInject!==undefined&&typeof credentials.allowPlaintextInject!=='boolean')w('plaintext','Plaintext injection switch is not boolean.','Check credential handling and use a boolean.');
 for(const rules of [c.permissions?.allow,c.permissions?.ask,c.permissions?.deny]){
  if(arr(rules).some(v=>/^[\w-]+\([^()]*\)\s+\S/.test(str(v))))w('permission-tail','Unexpected text after a permission selector.','Check the closing parenthesis and split separate rules.');
 }
 if(c.prUrlTemplate&&!/\{number\}/.test(str(c.prUrlTemplate)))w('url','No PR number placeholder.','Include {number} in the URL.');
 if(arr(c.sandbox?.credentials?.envVars).some(v=>!/^[_A-Za-z]\w*$/.test(str(v?.name))))w('variable','Unexpected credential variable name.','Check variable naming and credential scope.');
 if(arr(c.permissions?.deny).some(v=>/^(?:Write|MultiEdit|Glob)\(/.test(str(v))))w('path','Path rule may miss an operation.','Check Edit and Read coverage before relying on this rule.');
 if(c.crossSessionInbound==='prompt')w('inbound','Unexpected cross-session prompt mode.','Check supported inbound modes.');
 for(const k of ['promptCacheTtl','subagentPromptCacheTtl'])if(k in c&&!['5m','1h'].includes(c[k]))w(k,'Unexpected '+k+' interval.','Check the supported cache intervals.');
 if(arr(c.spinnerTipsOverride?.tips).some(v=>obj(v)&&!str(v.id)))w('tip','Custom tip without an identifier.','Assign a stable ID.');
 if([c,...entries(c.modelSettings).map(([,s])=>s)].some(s=>s?.maxEffortLevel!==undefined&&!['low','medium','high','xhigh','max'].includes(s.maxEffortLevel)))w('effort','Unrecognized maximum effort.','Review model-specific limits.');
 if('idleCompaction' in c&&typeof c.idleCompaction!=='boolean')w('idle','Non-boolean compaction flag.','Use true or false without quotes.');
 if(c.sandbox?.enableWeakerNestedSandbox===true)w('nested','Nested sandbox protection relaxed.','Review whether this exception is necessary.');
 if(c.autoMemoryDirectory&&!/^(?:~\/|\/|[a-z]:[\\/])/i.test(str(c.autoMemoryDirectory)))w('memory','Relative memory directory.','Verify the intended absolute path.');
}
function plugin(c,w,exists){
 hooks(c,w,exists);
 for(const k of Object.keys(c)){
  if(k.length<4||k.length>24)continue;
  const near=['homepage','description','version','author','repository','license','commands','skills','dependencies'].some(field=>field.length===k.length+1&&Array.from(field).some((_,i)=>field.slice(0,i)+field.slice(i+1)===k));
  if(near)w('spelling','Possible missing letter in a manifest key.','Check property spelling against the manifest schema.');
 }
 if(arr(c.dependencies).some(v=>v?.version==='latest'))w('dependency','Unbounded dependency version.','Use a supported version range.');
 if(arr(c.experimental?.monitors).some(v=>/\$\{user_config\./.test(str(v?.command))))w('monitor','Monitor interpolates user configuration.','Avoid injecting user values into commands.');
}
function market(c,w){
 if('plugin' in c)w('singular','Singular plugin field.','Check the plugins list.');
 for(const p of arr(c.plugins)){
  if(/\s/.test(str(p?.name)))w('name','Whitespace in plugin identifier.','Use hyphens.');
  if(/^[\w-]+\//.test(str(p?.source)))w('source','Ambiguous local plugin source.','Prefix repository paths with ./');
  if(typeof p?.hooks==='string'&&p.strict!==false)w('hooks','Separate hook path in a marketplace entry.','Check the plugin manifest and strict loading rules.');
 }
}
function misc(c,w){
 if(c['amp.updates.mode']==='never')w('updates','Unexpected update mode.','Review supported update modes.');
 if(arr(c['amp.mcpPermissions']).some(p=>!obj(p?.matches)))w('permissions','Missing structured server selector.','Specify the server properties to match.');
 for(const [,s] of entries(c['amp.mcpServers']))if(entries(s?.env).some(([,v])=>str(v).includes('${amp:id-token}')))w('identity','Identity token in process environment.','Keep identity tokens in HTTPS headers.');
}
// Feature names from https://developers.openai.com/codex/config-schema.json
// SHA256 fa77604156502b1de892580f3f230ce0dcd93df59d8a1ab565549422fcd9447c
const featureKeys=new Set('agent_message_board agent_message_board_mcp analytics_plan_history api_key_cyber_access_programs api_key_model_discovery app_server_websocket_compression apply_patch_freeform apply_patch_preserve_line_endings apply_patch_streaming_events apps apps_early_resource_discovery apps_mcp_path_override async_compaction async_compaction_root_only auth_elicitation background_paginated_rollout_migration bedrock_setup_wizard browser_annotation_api browser_use browser_use_external browser_use_full_cdp_access catalog_apps_instructions chatgpt_account_switching chronicle cli_daybreak cli_resume_account_check code_mode code_mode_all_tools_schema code_mode_buffered_exec code_mode_host code_mode_host_grpc code_mode_host_output_truncation code_mode_interrupt code_mode_mcp_result_dedup code_mode_only code_mode_only_strict_3p_tools code_mode_prewarm code_mode_schema_composition code_mode_tool_description_first code_mode_tool_search codex_apps_mcp_2026_07_28 codex_git_commit codex_hooks collab collaboration_modes command_sessions_world_state compact_filesystem_context compaction_image_budget compress_skill_paths computer_use concurrent_reasoning_summaries config_tools connector_tool_result_passthrough connectors content_item_kinds context_management credential_masking critical_path_timing current_time_reminder cwd_relative_turn_diffs daemon_auto_start daemon_updates daybreak_program_propagation default_mode_request_user_input defer_async_user_messaging defer_current_time_tool defer_environment_context defer_goal_tools defer_image_generation defer_mailbox_preemption deferred_executor deferred_tool_world_state elevated_windows_sandbox enable_experimental_windows_sandbox enable_fanout enable_mcp_apps enable_request_compression exec_permission_approvals executed_tool_call_metadata executor_capability_discovery executor_capability_discovery_v2 experimental_use_unified_exec_tool experimental_windows_sandbox external_agent_memory_import external_migration fast_mode file_backed_tool_audio gateway_setup_wizard gcp_setup_wizard goals guardian_approval guardian_audio_transcription guardian_conversation_history_tools guardian_denial_reconsideration guardian_enhanced_node_repl_transcripts guardian_ext guardian_include_additional_context guardian_native_action_framing guardian_native_multi_agent_history guardian_nested_approval_context guardian_node_repl_transcript_images guardian_recorded_items guardian_reuse_parent_compaction guardian_root_handoff_context guardian_trust_orchestrator_connectors guardianv2 guardianv2_decisions_comparison guardianv3 hide_model_catalog_in_context hooks host_skills_read image_detail_original image_generation image_generation_animation image_resize_notice imagegenext in_app_browser in_app_chat in_app_dictation in_app_local_automation in_app_updates in_app_voice incremental_exec_tools incremental_tools incremental_tools_legacy incremental_tools_legacy_gcp instant_interrupt interrupt_on_cancel item_ids js_repl js_repl_tools_only local_thread_store_compression local_thread_store_shared_compression login_shell_package_path mcp_2026_07_28 mcp_connection_sharing mcp_lazy_stdio_startup mcp_oauth_refresh_coordination mcp_refresh_reason_telemetry mcp_shared_repl_cwd mcp_tool_list_changed memories memory_tool mentions_v2 model_catalog_in_context model_catalog_lookup multi_agent multi_agent_mode multi_agent_v2 multi_agent_v2_dynamic_tools multi_env_copy_file multi_environment_mcp network_proxy non_prefixed_mcp_tool_names nonfatal_clock_read_errors omit_app_server_notification_media omit_skill_descriptions omit_tool_namespace_descriptions output_token_replay pathless_host_skills per_environment_context personality pets pets_creation plugin_discovery_prefetch plugin_hooks plugin_sharing plugins powershell_shell_version prediction_preserve_parent_tools prefer_mxc prefer_search_mcp prevent_idle_sleep psp realtime_conversation realtime_frames_local reasoning_effort_override recommended_plugins remote_compaction_v2 remote_control remote_models remote_plugin request_permissions request_permissions_tool request_rule resize_all_images respect_system_proxy responses_websockets responses_websockets_v2 restored_history_prewarm retain_client_developer_messages retain_client_tool_outputs reuse_executor_config_for_mcp rollout_budget runtime_agent_instances runtime_metrics safe_image_decoder search_tool secret_auth_storage send_async_message send_message_to_user_async shell_snapshot shell_snapshot_v2 shell_tool shell_zsh_fork simplified_selection_hints skill_catalog_deltas skill_env_var_dependency_prompt skill_mcp_dependency_install skill_search skip_host_skill_discovery sleep_tool sqlite stable_environment_tools standalone_web_search statsig_gates steer step_model_switching subagent_default_context_limits subagent_thread_environments suppress_model_change_announcements system_proxy_fallback telepathy terminal_resize_reflow terminal_visualization_instructions token_budget tool_call_mcp_elicitation tool_registry tool_search tool_search_always_defer_mcp_tools tool_suggest transcript_v2 tui_app_server tui_dots tui_extensions_statusline tui_multi_backend tui_workspace ultrafast_mode unavailable_dummy_tools unbounded_connection_retries undo unified_exec unified_exec_tty unified_exec_zsh_fork unified_image_budget untrusted_as_tool_output use_agent_identity use_legacy_landlock use_linux_sandbox_bwrap use_xaa utc_environment_date view_image wake_on_agent_messages web_search web_search_cached web_search_indexed_default web_search_request windows_sandbox_service workspace_dependencies workspace_owner_usage_nudge worktrees write_stdin_approval'.split(' '));
function codex(raw,w){
 const data=new Map(),servers=new Set();
 let section='';
 for(const line of raw.split(/\r?\n/)){
  if(/"""|'''/.test(line))return;
  const s=line.trim();
  if(s.startsWith('[')){
   if(/^\[[\w.-]+\s*$/.test(s))w('table','Unclosed TOML table.','Close the bracket.');
   section=s.match(/^\[([\w.-]+)\]\s*(?:#.*)?$/)?.[1]||'?';
   if(/^mcp_servers\.[\w-]+$/.test(section))servers.add(section);
   continue;
  }
  const m=s.match(/^([\w.-]+)\s*=\s*(.+)$/);
  if(!m)continue;
  const k=section?section+'.'+m[1]:m[1];
  const v=m[2].replace(/\s+#.*$/,'').trim().replace(/^(['"])(.*)\1$/,'$2');
  data.set(k,v);
  if(k==='skills.max_context_tokens'&&/^\d+$/.test(v)&&Number(v)>10000)w('budget','Skill catalog budget exceeds the 10,000 token cap.','Reduce the budget or omit it to use the default.');
  if(/^features\.[\w-]+$/.test(k)&&!featureKeys.has(k.slice(9)))w('feature','Feature absent from the bundled schema snapshot.','Check the name against your installed Codex version.');
  if(k==='approvalMode')w('approval','Legacy approval mode.','Check approval_policy.');
  if(k==='profile')w('profile','Profile selector in project configuration.','Verify profile support in the installed CLI.');
  if(/(?:^|\.)api_key$/.test(k)&&/^sk-[\w-]{10,}/.test(v))w('key','Possible embedded key.','Use a credential reference and rotate exposed keys.');
  if(/^mcp_servers\.[\w-]+\.bearer_token$/.test(k))w('token','Inline bearer token field.','Use bearer_token_env_var.');
  if(k.endsWith('.default_tools_approval_mode')&&!['auto','prompt','approve','writes','read','all'].includes(v))w('mode','Unrecognized tool approval mode.','Review the installed client’s approval modes.');
  if(k==='features.non_prefixed_mcp_tool_names.server_names'&&/^\[\s*\d/.test(v))w('names','Server list contains a number.','Use quoted server names.');
  if(k.startsWith('approval_policy.granular.')&&!['sandbox_approval','rules','mcp_elicitations','request_permissions','skill_approval'].includes(m[1]))w('granular','Unrecognized granular approval field.','Verify field spelling before relying on this policy.');
  if(/^permissions\.[\w-]+\.network\.allowed_domains$/.test(k))w('domains','Legacy network allow list.','Check the profile network.domains table.');
  if(/^permissions\.[\w-]+\.extends$/.test(k)&&v===':danger-full-access')w('invalid-parent','This unrestricted built-in cannot be inherited.','Extend :workspace, :read-only or a valid named profile.');
 }
 for(const name of servers)if(!data.has(name+'.url')&&!data.has(name+'.command')&&data.get(name+'.enabled')!=='false')w('transport','MCP section has no local command or remote URL.','Verify transport or inherited configuration.');
 if((data.has('shell_environment_policy.exclude')||data.has('shell_environment_policy.include_only'))&&/^\s*\[shell_environment_policy\.filters\]/m.test(raw))w('filters','Overlapping shell environment filter formats.','Review the effective filters for this CLI version.');
 if(data.has('sandbox_mode')&&data.has('default_permissions'))w('shadow','Two sandbox selectors present.','Choose one consistent permission model.');
 if(data.get('features.network_proxy')!=='true'&&/^\s*\[permissions\.[\w-]+\.network\.domains\]/m.test(raw))w('proxy','Domain rules without a visible proxy setting.','Verify the effective network proxy configuration.');
}
module.exports={settings,plugin,market,misc,codex};
