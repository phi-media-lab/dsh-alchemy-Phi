import {createHash, randomUUID} from 'node:crypto';
import {existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import path from 'node:path';

const maxBytes = 1024 * 1024;
const initialFile = 'notes.md';
const decoder = new TextDecoder('utf-8', {fatal: true, ignoreBOM: true});

function ensureDirectory(dir, create) {
  if (create) {
    try { mkdirSync(dir, {mode: 0o700}); } catch (e) { if (e.code !== 'EEXIST') throw e; }
  }
  if (existsSync(dir) && (!lstatSync(dir).isDirectory() || realpathSync(dir) !== dir))
    throw new Error('Expected a real session directory.');
}

export function sessionDirectory(workspace, id, create = false) {
  if (!/^session-[\w-]{1,100}$/.test(id) || !path.isAbsolute(workspace))
    throw new Error('Open a DSH workspace session first.');
  let dir = realpathSync(workspace);
  for (const segment of ['.alchemy', 'sessions', id]) {
    dir = path.join(dir, segment);
    ensureDirectory(dir, create);
  }
  return dir;
}

function locate(dir, file, createParents = false) {
  if (typeof file !== 'string' || !file || file.length > 1024 || /[\\:\x00-\x1f]/.test(file))
    throw new Error('Expected a session-relative file name.');
  const parts = file.split('/');
  if (parts.some(p => !p || p.startsWith('.') || p === 'node_modules'))
    throw new Error('Expected a visible file inside this session.');
  let parent = dir;
  for (const name of parts.slice(0, -1)) {
    parent = path.join(parent, name);
    ensureDirectory(parent, createParents);
  }
  return path.join(parent, parts.at(-1));
}

function loadText(target) {
  const st = lstatSync(target);
  if (!st.isFile() || st.nlink !== 1 || st.size > maxBytes) throw new Error('Expected a UTF-8 text file of at most 1 MiB.');
  const source = decoder.decode(readFileSync(target));
  if (source.includes('\0')) throw new Error('Binary file.');
  return source;
}

function validateText(value) {
  if (typeof value !== 'string' || value.includes('\0') || Buffer.byteLength(value) > maxBytes)
    throw new Error('Expected UTF-8 text of at most 1 MiB.');
}

function atomicWrite(target, source) {
  const temp = path.join(path.dirname(target), '.' + randomUUID());
  writeFileSync(temp, source, {flag:'wx', mode:0o600});
  try { renameSync(temp, target); } finally { if (existsSync(temp)) unlinkSync(temp); }
}

function selected(dir) {
  try {
    const file = loadText(path.join(dir,'.active'));
    if (existsSync(locate(dir,file))) return file;
  } catch (e) { if (e.code !== 'ENOENT') throw e; }
  return initialFile;
}

function snapshot(dir, file) {
  const target = locate(dir,file);
  const source = file === initialFile && !existsSync(target) ? '' : loadText(target);
  return {file,source,revision:createHash('sha256').update(source).digest('hex')};
}

function list(dir) {
  const files = [];
  function visit(parent, prefix) {
    for (const entry of readdirSync(parent,{withFileTypes:true})) {
      if (entry.name.startsWith('.') || entry.name === 'node_modules') continue;
      const file = prefix + entry.name, target = path.join(parent,entry.name);
      if (entry.isDirectory()) visit(target,file+'/');
      else if (entry.isFile()) {
        try { loadText(target); files.push(file); } catch { /* Binary, oversized or removed. */ }
      }
    }
  }
  if (existsSync(dir)) visit(dir,'');
  if (!files.includes(initialFile) && !existsSync(path.join(dir,initialFile))) files.push(initialFile);
  return {code:files.sort().map(file=>({file,label:file})),images:[],directory:dir};
}

export function files(workspace, sessionId, request, writable, selection = {}) {
  const {operation,file} = request;
  const mutating = ['create','write','edit'].includes(operation);
  if (mutating && !writable) throw new Error('Enable workspace-write in the DSH session to save changes.');
  const dir = sessionDirectory(workspace,sessionId,mutating || (operation==='openFile' && writable));
  if (operation === 'files') return list(dir);
  if (operation === 'create') {
    const source = request.source ?? '';
    validateText(source);
    writeFileSync(locate(dir,file,true),source,{flag:'wx',mode:0o600});
    delete selection.file;
    atomicWrite(path.join(dir,'.active'),file);
    return snapshot(dir,file);
  }
  const current = snapshot(dir,file ?? selection.file ?? selected(dir));
  if (operation === 'openFile') {
    if (writable) {
      atomicWrite(path.join(dir,'.active'),current.file);
      delete selection.file;
    } else { selection.file = current.file; }
    return current;
  }
  if (operation === 'editor' || operation === 'read') return current;
  if (operation !== 'write' && operation !== 'edit') throw new Error('Unknown editor operation.');
  if (current.revision !== request.revision)
    throw Object.assign(new Error('The file changed. Read the current revision before saving.'),{code:'CONFLICT'});
  let source = request.source;
  if (operation === 'edit') {
    const {before,after} = request;
    if (typeof before !== 'string' || !before || typeof after !== 'string' ||
        current.source.indexOf(before) < 0 || current.source.indexOf(before) !== current.source.lastIndexOf(before))
      throw new Error('The edit must match one unique, non-empty passage.');
    source = current.source.replace(before,()=>after);
  }
  validateText(source);
  atomicWrite(locate(dir,current.file),source);
  return snapshot(dir,current.file);
}
