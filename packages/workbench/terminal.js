import {randomUUID} from 'node:crypto';

import {terminalOwner,useTerminal} from './terminal-io.js';

// DSH owns the PTY, terminal emulator, resize ordering, retention and browser
// stream. Only terminals allocated here may be addressed by a student tool.
export class SharedTerminals {
  constructor(controller) { this.controller=controller;this.sessions=new Map(); }

  info(sessionId) {
    const shared=this.sessions.get(sessionId);
    if (!shared) return null;
    return this.controller.list(sessionId).find(t=>t.id===shared.id) ?? null;
  }

  async open(agent,signal,directory) {
    const policy=agent.ctx.get('sandboxPolicy').resolve({session:agent.session});
    const key=JSON.stringify([policy.mode,policy.workspaceRoot,...(policy.additionalWritableRoots??[]).slice().sort()]);
    let shared=this.sessions.get(agent.id);
    if (shared && !shared.pending && this.info(agent.id)?.state!=='running') shared=undefined;
    if (shared && shared.policy!==key) throw new Error('会话权限已改变，请关闭旧的共享终端，再打开一个新的。');
    if (shared) {await shared.pending;return shared.id;}

    const id='alchemy-'+randomUUID();
    const owner=terminalOwner(agent,policy,directory);
    shared={id,policy:key};
    this.sessions.set(agent.id,shared);
    try {
      shared.pending=this.controller.create(owner,{id,cols:100,rows:30},signal);
      await shared.pending;
      this.controller.rename(agent,id,'Ghostty');
      agent.ctx.effect(()=>()=>{if(this.sessions.get(agent.id)===shared)this.sessions.delete(agent.id);});
      return id;
    } catch(error) {this.sessions.delete(agent.id);throw error;}
    finally {delete shared.pending;}
  }

  async use(agent,request,signal,directory) {
    const id=await this.open(agent,signal,directory);
    return useTerminal(this.controller,agent,id,request);
  }
}
