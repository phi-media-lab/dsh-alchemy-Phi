import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,realpathSync,symlinkSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {files,sessionDirectory} from './files.js';

test('a person and an AI agent see one revision, isolated from the next session', t=>{
  const root=realpathSync(mkdtempSync(path.join(tmpdir(),'alchemy-')));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const call=(operation,args={},id='session-one',writable=true)=>files(root,id,{operation,...args},writable);
  const initial=call('editor',{},'session-one',false);
  assert.equal(initial.file,'notes.md');
  assert.equal(existsSync(path.join(root,'.alchemy')),false);
  const first=call('create',{file:'trial/a.txt',source:'first\n'});
  assert.deepEqual(call('editor'),first);
  const edited=call('edit',{...first,before:'first',after:'next'});
  assert.equal(call('read').source,'next\n');
  assert.throws(()=>call('write',{...first,source:'stale'}),{code:'CONFLICT'});
  assert.equal(call('files',{},'session-two').code.length,1);
  assert.throws(()=>call('write',{...edited,source:'denied'},'session-one',false),/workspace-write/);
  assert.throws(()=>call('create',{file:'../escape.txt'}));
  const home=sessionDirectory(root,'session-one');
  symlinkSync(root,path.join(home,'outside'),'dir');
  assert.throws(()=>call('create',{file:'outside/escape.txt'}));
  assert.equal(existsSync(path.join(root,'escape.txt')),false);
});
