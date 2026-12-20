'use strict';

// Inspect simple script bodies as data. Never evaluate shell syntax or log it.
const empty = 'Replace the placeholder with a real check.';
const missing = 'Check the referenced package script and its spelling.';
const review = 'Review the command manually. Static inspection reached its limit.';
const invalid = 'Replace the command that exits with failure.';
const cycle = 'Break the circular package script reference.';
const file = 'Check the missing or inaccessible local Node entry file.';
const runnable = 'candidate';

module.exports = function evidence(scripts, matchesTarget) {
  const cache = new Map();
  let inspections = 0;
  function inspect(name, stack = new Set()) {
    if (stack.has(name)) return cycle;
    if (cache.has(name)) return cache.get(name);
    if (!Object.hasOwn(scripts, name) || typeof scripts[name] !== 'string') return missing;
    const body = scripts[name].trim();
    if (!body || /no test specified/i.test(body)) return empty;
    if (body.length > 4096 || stack.size >= 16 || ++inspections > 256) return review;
    stack.add(name);
    const checked = examine(body, stack);
    // Lifecycle hooks can supply the actual check or generate its entry file.
    const hooks = ['pre','post'].some(prefix => Object.hasOwn(scripts, prefix+name));
    const result = hooks && (checked === empty || checked === file) ? null : checked;
    stack.delete(name);
    cache.set(name, result);
    return result;
  }

  function examine(body, stack) {
    // Match whole quoted literals first. Do not split operators in quoted strings.
    // Unwrap only literal script names. Dynamic shell expansions remain unknown.
    const normalized=require('./npm-options')(body).replace(/^((?:npm|yarn|pnpm|bun)\s+run(?:-script)?\s+)(['"])([\w:@./+-]+)\2(?=\s|$)/,'$1$3');
    // A final identity filter behind && cannot turn a failed runner into success.
    // Replace only this literal sink, never an arbitrary AWK program or pipeline.
    const chained=normalized.replace(/(&&\s*)awk\s+(?:'1'|"1"|1)$/, '$1:');
    const shell = chained.replace(/'[^']*'|"[^"]*"/g,'LITERAL');
    if (/^node\s+(?:-e|--eval)\s+(['"])\s*console\.log\([^()]*\);?\s*\1$/.test(body)) return empty;
    const directExit = /^node\s+(?:-e|--eval)\s+(['"])process\.exit\(\s*(\d*)\s*\);?\1$/.exec(body);
    if (directExit) return Number(directExit[2]) ? invalid : empty;
    if (/['"]/.test(shell) || /[\\\x60]|\$\(/.test(body))return null;
    // In a default shell the final stage can hide the check's failure.
    // Unknown pipeline semantics (including explicit pipefail) remain unverified.
    if (/^(?:node|npm|pnpm|yarn|bun|pytest|cargo|go|jest|vitest)\b[^|;&<>\n]*\|\s*(?:cat|tee|head|tail|sed|awk)(?:\s|$)/.test(shell))
      return 'A pipeline can hide an earlier failure. Propagate the test exit status.';
    if (/[;()|&]/.test(shell)) {
      return require('./shell-flow')(shell,part=>simple([part],stack),{runnable,empty,invalid});
    }
    if (/[$<>\n]/.test(body))return null;
    return simple([shell],stack);
  }
  function simple(parts,stack){
    let work = false;
    for (let part of parts) {
      part = part.trim().replace(/^(?:[A-Za-z_]\w*=[\w./:-]+\s+)+/, '').trim();
      if (/^(?:cd|pushd)\s+/.test(part)) return null;
      if (/^(?:false|exit\s+[1-9]\d*)$/.test(part)) return invalid;
      if (/^exit(?:\s+0)?$/.test(part)) break;
      if (/[;&]/.test(part) || (part.includes('LITERAL') && !/^(?:echo|printf)\s/.test(part))) return null;
      if (/^(?:echo|printf|true|:)(?:\s|$)/.test(part)) continue;
      if (/^npm\s+run(?:-script)?\s+-/.test(part)) return null;
      const alias = /^(?:npm|yarn|pnpm|bun)\s+(?:run(?:-script)?\s+([\w:@./+-]+)|(test|start))$/.exec(part);
      if (alias) {
        const child = inspect(alias[1] || alias[2], stack);
        if (child === empty) continue;
        if (child !== runnable) return child;
      } else {
        const node = /^node\s+(?:--test\s+)?((?:\.\/)?[\w./-]+\.(?:[cm]?js|[cm]?ts))(?:\s|$)/.exec(part);
        if (node && !node[1].startsWith('/') && !node[1].split('/').includes('..') &&
            !matchesTarget(node[1])) return work ? null : file;
        if (!/^[\w./-]+(?:\s|$)/.test(part)) return null;
      }
      work = true;
    }
    return work ? runnable : empty;
  }
  return name => {
    const result = inspect(name);
    if (result === null) return undefined;
    return result === runnable ? null : result;
  };
};
