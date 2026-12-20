'use strict';
// File names narrow discovery. Only code signals count as test evidence.
const profiles = {
  Java: {
    ext:'java',manifest:/^(?:pom\.xml|build\.gradle(?:\.kts)?)$/,
    test:/@\s*(?:[\w.]+\.)?(?:Test|ParameterizedTest|RepeatedTest|TestFactory|TestTemplate)\b|extends\s+TestCase\b/,
    assertion:/\b(?:assert[A-Z]\w*|fail|verify|expectThat)\s*\(/,
    advice:'Check test sources and JUnit discovery in Maven or Gradle.'
  },
  'C#': {
    ext:'cs',manifest:/\.(?:csproj|sln|slnx)$/i,
    test:/\[\s*(?:[\w.]+\.)?(?:Fact|Theory|Test|TestCase|TestMethod|DataTestMethod)(?:Attribute)?\b/,
    assertion:/\b(?:Assert|CollectionAssert|StringAssert)\.\w+|\.Should\s*\(/,
    advice:'Review the selected .NET test project and its test adapter before running dotnet test.'
  },
  PHP: {
    ext:'php',manifest:/^(?:composer\.json|phpunit\.xml(?:\.dist)?)$/,
    test:/\bextends\s+[\w\\]*TestCase\b|#\[\s*Test\b|^\s*(?:it|test)\s*\(/m,
    assertion:/\b(?:assert[A-Z]\w*|expectException\w*|expect|fail)\s*\(/,
    advice:'Review PHPUnit or Pest discovery and the test suite paths in phpunit.xml.'
  },
  Ruby: {
    ext:'rb',manifest:/^(?:Gemfile|Rakefile|.+\.gemspec)$/,
    test:/\b(?:Minitest::Test|Test::Unit::TestCase|RSpec\.describe|ActiveSupport::TestCase)\b|^\s*(?:describe|context)\s+.+\sdo\b/m,
    assertion:/\b(?:assert(?:_\w+)?|refute(?:_\w+)?|expect|must_\w+)\b/,
    advice:'Check the test or spec directory and the Minitest or RSpec task in your bundle.'
  },
  Swift: {
    ext:'swift',manifest:/^(?:Package\.swift|.+\.xcodeproj)$/,
    test:/\bXCTestCase\b|@Test\b/,
    assertion:/\bXCT(?:Assert\w*|Fail|Unwrap)\s*\(|#(?:expect|require)\s*\(/,
    advice:'Review XCTest or Swift Testing targets in Package.swift or your Xcode scheme.'
  }
};
function classify(ext,source) {
  const match=Object.entries(profiles).find(([,p])=>p.ext===ext);
  if (!match) return null;
  const [language,p]=match;
  const code=source.slice(0,131072).replace(/\/\*[\s\S]*?\*\/|"""[\s\S]*?"""|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|\/\/[^\n]*/g,' ')
    .replace(/^[ \t]*#(?!\[|expect|require).*$/gm,'');
  const test=p.test.test(code);
  return {language,test,assertion:test && p.assertion.test(code)};
}
function discover(files) {
  const stats=new Map(), queue=[''];
  let budget=4000,reads=200,limited=false;
  function record(language) {
    if (!stats.has(language)) stats.set(language,{language,manifest:false,sources:0,tests:0,assertions:0,advice:profiles[language].advice});
    return stats.get(language);
  }
  function evaluate(f,path){
      for(const [language,p] of Object.entries(profiles))
        if (p.manifest.test(f) && files.exists(path)) record(language).manifest=true;
      const ext=f.split('.').pop().toLowerCase();
      if (/\.(java|cs|php|rb|swift)$/i.test(f) && f!=='Package.swift') {
        const lang=Object.keys(profiles).find(key=>profiles[key].ext===ext);
        const row=record(lang);
        row.sources++;
        if (reads<=0) { limited=true; return true; }
        if (reads<100 && !/test|spec/i.test(path)) {limited=true;return true;}
        reads--;
        const source=files.read(path);
        if (!source || source.length>131072) limited=true;
        const result=classify(ext,source);
        if(result.test) row.tests++;
        if(result.assertion) row.assertions++;
        return true;
      }
      return false;
  }
  if(files.discover){
    const [flag,...paths]=files.discover();
    limited=flag==='1';
    for(const path of paths)evaluate(path.split('/').pop(),path);
    queue.length=0;
  }
  while (queue.length && budget>0) {
    const dir=queue.shift();
    const entries=files.entries?.(dir||'.');
    const types=entries && new Map(entries.map(e=>[e.name,e]));
    for (const f of (types?[...types.keys()]:files.listDir(dir||'.')).sort()) {
      if(types && !types.get(f).isFile() && !types.get(f).isDirectory())continue;
      if (--budget<0) break;
      if (/^(?:\.|node_modules$|build$|target$|vendor$|dist$|bin$|obj$|coverage$|examples?$|fixtures?$|Pods$)/i.test(f)) continue;
      const path=dir?dir+'/'+f:f;
      if (!evaluate(f,path) && (types ? types.get(f).isDirectory() : files.matchesTarget(path+'/'))) {
        if (path.split('/').length<12 && queue.length<1000) queue.push(path);
        else limited=true;
      }
    }
  }
  return {languages:[...stats.values()].filter(r=>r.sources || r.manifest),limited:limited||budget<=0};
}
module.exports={discover,classify};
