'use strict';
const fs = require('fs');
const path = require('path');

// Only inspect regular local files. Never follow links out of the selected tree.
module.exports = (root, reuse=false) => {
  // Only for the lifetime of one read-only scan. Never reuse metadata for writes.
  const bodies=new Map(), directories=new Map();
  let bytesLeft=4*1024*1024, entriesLeft=8000;
  function info(name) {
    if (!name || path.isAbsolute(name) || name.includes('\0')) return null;
    const rel = path.relative(root, path.resolve(root, name));
    if (path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') return null;
    let current = root, stat;
    try {
      for (const part of rel.split(path.sep)) {
        current = path.join(current, part);
        stat = fs.lstatSync(current,{throwIfNoEntry:false});
        if (!stat || stat.isSymbolicLink()) return null;
      }
      return { current, stat };
    } catch { return null; }
  }
  function read(name) {
    if(bodies.has(name))return bodies.get(name);
    const file = info(name);
    if (!file?.stat.isFile() || file.stat.size > 524288) return '';
    try {
      const body=fs.readFileSync(file.current,'utf8');
      if(reuse && file.stat.size<=bytesLeft && bodies.size<256){
        bodies.set(name,body);
        bytesLeft-=file.stat.size;
      }
      return body;
    } catch { return ''; }
  }
  function entries(name){
    if(directories.has(name))return directories.get(name).slice();
    const dir=info(name);
    if(!dir?.stat.isDirectory())return [];
    try{
      const data=fs.readdirSync(dir.current,{withFileTypes:true});
      if(reuse && data.length<=entriesLeft && directories.size<1000){
        directories.set(name,data.slice());
        entriesLeft-=data.length;
      }
      return data;
    }catch{return [];}
  }
  return {
    read,
    fileSize:name=>{const f=info(name);return f?.stat.isFile()?f.stat.size:null;},
    matchesTarget: name => {
      const file = info(name);
      return Boolean(name.endsWith('/') ? file?.stat.isDirectory() : file?.stat.isFile());
    },
    exists: name => Boolean(info(name)),
    entries,
    listDir:name=>entries(name).map(e=>e.name)
  };
};
