'use strict';
const fs = require('fs');
const path = require('path');

// Only inspect regular local files. Never follow links out of the selected tree.
module.exports = root => {
  function info(name) {
    if (!name || path.isAbsolute(name) || name.includes('\0')) return null;
    const rel = path.relative(root, path.resolve(root, name));
    if (path.isAbsolute(rel) || rel.split(path.sep)[0] === '..') return null;
    let current = root, stat;
    try {
      for (const part of rel.split(path.sep)) {
        current = path.join(current, part);
        stat = fs.lstatSync(current);
        if (stat.isSymbolicLink()) return null;
      }
      return { current, stat };
    } catch { return null; }
  }
  function read(name) {
    const file = info(name);
    if (!file?.stat.isFile() || file.stat.size > 524288) return '';
    try { return fs.readFileSync(file.current, 'utf8'); } catch { return ''; }
  }
  return {
    read,
    matchesTarget: name => {
      const file = info(name);
      return Boolean(name.endsWith('/') ? file?.stat.isDirectory() : file?.stat.isFile());
    },
    exists: name => Boolean(info(name)),
    listDir: name => {
      try { return info(name)?.stat.isDirectory() ? fs.readdirSync(info(name).current) : []; }
      catch { return []; }
    }
  };
};
