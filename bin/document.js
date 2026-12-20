'use strict';
const formats=['md','rst','adoc','asciidoc','asc','markdown',''];
function locate(files) {
  const names=files.listDir('.').sort();
  for (const ext of formats) {
    const name=names.find(f=>f.toLowerCase()==='readme'+(ext?'.'+ext:''));
    if (name && files.matchesTarget(name)) return name;
  }
  return null;
}
// Normalize structural hints only. Never resolve includes or evaluate directives.
function normalize(name,text) {
  const fence=String.fromCharCode(96).repeat(3);
  const title=(m,t)=>'# '+t;
  if (/\.rst$/i.test(name)) {
    return text.replace(/^([^\r\n]+)\r?\n[=~^-]{3,}[ \t]*\r?$/gm,title)
      .replace(/^\.\. (?:code-block|sourcecode|code)::[ \t]*(\w+)[ \t]*\r?\n((?:[ \t][^\n]*\n|\r?\n)*(?:[ \t][^\n]*)?)/gm,
        (_,language,code)=>fence+language+'\n'+code.trim()+'\n'+fence+'\n')
      .replace(/\x60([^\n\x60]+?) <([^>\n]+)>\x60_/g,'[$1]($2)');
  }
  if (/\.(?:adoc|asciidoc|asc)$/i.test(name)) {
    return text.replace(/^={1,6}[ \t]+(.+)$/gm,title)
      .replace(/^\[source,[ \t]*(\w+)\]\r?\n----\r?\n([\s\S]*?)^----\r?$/gm,(_,lang,code)=>fence+lang+'\n'+code+fence)
      .replace(/(?:link|xref):([^ \n[]+)\[([^\]\n]*)\]/g,'[$2]($1)');
  }
  return text;
}
module.exports={locate,normalize};
