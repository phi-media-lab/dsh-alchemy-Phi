export function terminalOwner(agent,policy,directory) {
  const provider=agent.ctx.get('subprocess');
  // The native browser controller normally starts user shells. Allocate the
  // PTY there, with the student's ordinary sandbox around the shell itself.
  const subprocess={
    terminalEnvironment:(...args)=>provider.terminalEnvironment(...args),
    resolveExecutable:(...args)=>provider.resolveExecutable(...args),
    async spawnTerminal(input) {
      const spec=input;
      const argv=policy.mode==='danger-full-access'?spec.argv:
        (await agent.ctx.get('sandbox').confine(spec.argv,policy,spec.signal)).argv;
      return provider.spawnTerminal({...spec,argv});
    }
  };
  return {id:agent.id,session:agent.session,ctx:{
    get(name) {
      if (name==='subprocess') return subprocess;
      if (name==='workingDirectory') return {ensure:async(_,signal)=>{await agent.ctx.get(name).ensure(agent,signal);return directory;}};
      return agent.ctx.get(name);
    },
    effect:(...args)=>agent.ctx.effect(...args)
  }};
}

export async function useTerminal(controller,agent,id,request) {
  // Adapter for DSH 0.2.2-rc.1: use the same headless screen and ordered input
  // queue as the browser. Attaching another stream would steal its keyboard.
  const term=controller.terminal(agent,id);
  if (typeof term.enqueue!=='function' || !term.screen?.buffer || !term.handle?.write)
    throw new Error('当前 DSH 终端接口与实验插件不兼容。');
  if (request.operation==='terminalSend') {
    if (typeof request.text!=='string' || Buffer.byteLength(request.text)>65536)
      throw new Error('终端输入超过 64 KiB 或不是文本。');
    await term.enqueue(()=>term.handle.write(request.text+(request.enter===false?'':'\r')));
  }
  return term.enqueue(()=>{
    const b=term.screen.buffer.active,lines=[];
    for(let i=Math.max(0,b.length-160);i<b.length;i++) lines.push(b.getLine(i).translateToString(true));
    return {id,state:term.info.state,cols:term.info.cols,rows:term.info.rows,screen:lines.join('\n').trimEnd()};
  });
}
