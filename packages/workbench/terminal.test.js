import assert from 'node:assert/strict';
import test from 'node:test';
import {SharedTerminals} from './terminal.js';

test('simultaneous UI and agent tool calls share the confined PTY and its directory', async () => {
  const launched = [], terminals = new Map();
  const directory = '/workspace/.alchemy/sessions/session-one';
  const policy = {mode:'workspace-write',workspaceRoot:'/workspace'};
  const services = {
    sandboxPolicy:{resolve:()=>policy},
    sandbox:{confine:async argv=>({argv:['confined',...argv]})},
    subprocess:{spawnTerminal:async spec=>{launched.push(spec);}},
    workingDirectory:{ensure:async()=>'/workspace'}
  };
  const agent = {id:'session-one',session:{},ctx:{get:name=>services[name],effect:fn=>fn()}};
  const controller = {
    list:id=>[...terminals.values()].filter(t=>t.owner===id),
    async create(owner,{id},signal) {
      const cwd=await owner.ctx.get('workingDirectory').ensure(owner,signal);
      await owner.ctx.get('subprocess').spawnTerminal({argv:['sh'],cwd,signal});
      terminals.set(id,{id,owner:owner.id,state:'running'});
    },
    rename(){}
  };
  const hub = new SharedTerminals(controller);
  const open = ()=>hub.open(agent,AbortSignal.timeout(1000),directory);
  const [panel,viaTool]=await Promise.all([open(),open()]);
  assert.equal(panel,viaTool);
  assert.equal(launched.length,1);
  assert.deepEqual(launched[0].argv,['confined','sh']);
  assert.equal(launched[0].cwd,directory);
  policy.mode='read-only';
  await assert.rejects(open());
});
