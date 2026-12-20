'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {execFileSync:run,spawnSync}=require('node:child_process');
const assert=require('node:assert/strict');
const binary=path.resolve(process.argv[2]);
const d=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),'frc-native-'));
let count=0;
const file=p=>path.join(d,p);
function write(name,text){
 fs.mkdirSync(path.dirname(file(name)),{recursive:true});
 fs.writeFileSync(file(name),text);
}
function compare(state){
 const expected=JSON.parse(run(process.execPath,['bin/check.js',d,'--json']));
 const raw=run(binary,[...(process.platform==='darwin'?['--apple-git']:[]),d,'--json'],{env:{...process.env,GIT_DIR:file('wrong')}});
 assert(!raw.includes('PRIVATE_SENTINEL'));
 const report=JSON.parse(raw);
 assert.equal(report.envStatus,state);
 assert.deepEqual(report,expected);
 count++;
}
try{
 compare('unknown');
 const git=(...args)=>run('git',['-c','core.excludesFile=/dev/null',...args],{cwd:d});
 git('init','-q');
 write('.gitignore','!.env\n');
 write('.env','PRIVATE_SENTINEL');
 write('AGENTS.md','Always run npm test.\n');
 write('package.json','{"scripts":{"test":"npm run nonexistent"}}');
 write('README.md','# One\n[guide](docs/guide.md)\n🐦\0end\n');
 write('docs/guide.md','Text');
 compare('unignored');
 write('.gitignore','/.env\n');
 write('.github/PULL_REQUEST_TEMPLATE/questions.md','## Review');
 write('llms.txt','# One\n- [Guide](https://example.org/a)\n');
 write('.mcp.json',JSON.stringify({mcpServers:{x:{url:'https://example.org'},y:{url:'https://a:b@example.org'}}}));
 compare('ignored');
 write('README.md','# Links\n[Guide](docs/guide.md) [Missing](../leak) [Encoded](%2e%2e/leak) [UTF](docs/%CE%B1.md) [Bad](%FF) [Drive](C%3A/foo)\n');
 write('docs/α.md','Sample');
 for(const config of [
  '/*🐦*/\r\n{"servers":{\n// hello\n "x":{"url":"https://example.org/a//b"}}}',
  '{"servers":{"one":{"command":"/* not a comment */"}}}//tail',
  '{"servers":{}}/* unclosed',
  '{/* multiple\nlines */ "servers": { "x": {} }}'
 ]){
  write('.vscode/mcp.json',config);
  compare('ignored');
 }
 fs.symlinkSync(file('AGENTS.md'),file('CLAUDE.md'));
 fs.symlinkSync(file('docs'),file('.cursor'));
 write('GEMINI.md','x'.repeat(524289));
 compare('ignored');
 write('Cargo.toml','[package]\nname="test"\n');
 write('src/lib.rs','// #[test]\n#[test]\nfn real(){assert_eq!(2,2);}\n/* #[test] */\n');
 compare('ignored');
 for(const [p,source] of Object.entries({
  'α/CartTest.java':'@Test void check(){assertEquals(1,1);}',
  'β/CartTest.cs':'[Fact] public void Check(){Assert.True(true);}',
  'γ/CartTest.php':'class Cart extends TestCase {function testA(){assertTrue(true);}}',
  'δ/CartTest.rb':'class Cart < Minitest::Test\n def test_x; assert true; end\nend',
  '🐦/CartTest.swift':'@Test func check() { #expect(true) }',
  'Package.swift':'// swift-tools-version: 5.9',
  'src/nested.rs':'#[tokio::test]\nasync fn case1() {prop_assert!(true);}',
  'vendor/excluded.rs':'#[test] fn ignored(){}',
  'src/masked.rs':'/* #[test] */ const S: &str = r#"#[test]"#;'
 }))write(p,source);
 compare('ignored');
 write('src/lib.rs','#[test] fn test() { /* no assertion */ }');
 compare('ignored');
 git('add','-f','--','.env');
 compare('tracked');
 git('rm','--cached','--quiet','--','.env');
 fs.unlinkSync(file('.env'));
 fs.symlinkSync(file('AGENTS.md'),file('.env'));
 compare('unknown');
 for(const flag of ['--fix','--init','--sync','--stream','--unknown']){
  assert.notEqual(spawnSync(binary,[d,flag]).status,0);
 }
 assert.equal(fs.readFileSync(file('AGENTS.md'),'utf8'),'Always run npm test.\n');
 console.log(count,'complete reports matched and 5 unsupported options refused.');
}finally{fs.rmSync(d,{recursive:true,force:true});}
