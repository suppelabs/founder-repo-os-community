'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'frc-ext-'));
const write=(p,text)=>{fs.mkdirSync(path.dirname(path.join(root,p)),{recursive:true});fs.writeFileSync(path.join(root,p),text);};
const scan=()=>JSON.parse(require('node:child_process').execFileSync(process.execPath,[path.resolve(__dirname,'../bin/check.js'),root,'--json']));
try {
  for (const [file,doc] of [
    ['README.rst','Cart\n====\n\n.. code-block:: bash\n\n    npm test\n\nSee '+String.fromCharCode(96)+'reference <missing.rst>'+String.fromCharCode(96)+'_'],
    ['Readme.asciidoc','= Cart\n\n[source,bash]\n----\nnpm test\n----\nxref:missing.adoc[Guide]'],
    ['README.adoc','= Cart\n[source,sh]\n----\nnpm test\n----\nlink:missing.adoc[Guide]']
  ]) {
    write(file,doc+'\nVerify the cart total after installing dependencies. Check the expected result and review documentation.');
    const r=scan();
    assert.equal(r.readiness.readme,file);
    assert.ok(r.checks.find(c=>c.id==='readme').ok);
    for(const id of ['docs-title','docs-example'])assert.equal(r.audit.find(a=>a.id===id).status,'pass',file+' '+id);
    assert.equal(r.audit.find(a=>a.id==='links').status,'fail');
    fs.unlinkSync(path.join(root,file));
  }
  for(const [ext,source] of Object.entries({
    java:'@Test void add() {assertEquals(3,add(1,2));}',
    cs:'[Fact] public void Add() {Assert.Equal(3, Add(1,2));}',
    php:'class Cart extends TestCase {function testSum() { $this->assertSame(3,add(1,2)); }}',
    rb:'class CartTest < Minitest::Test\n def test_sum\n assert_equal 3, add(1,2)\n end\nend',
    swift:'@Test func add() { #expect(sum(1,2)==3) }'
  })) {
    write('src/tests/Cart.'+ext,source);
    write('src/fake.'+ext,'// '+source.split('\n')[0]);
    write('vendor/Cart.'+ext,source);
  }
  const r=scan();
  assert.equal(r.readiness.ecosystems.languages.length,5);
  for(const row of r.readiness.ecosystems.languages) {
    assert.equal(row.tests,1,row.language);
    assert.equal(row.assertions,1,row.language);
  }
  console.log('README formats, missing links and five language profiles passed.');
} finally {fs.rmSync(root,{recursive:true,force:true});}
