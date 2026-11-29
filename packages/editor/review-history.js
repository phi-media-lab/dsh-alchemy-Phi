// A tool result is a saved PTY screen. It can still show output from earlier commands.
export function terminalEvents(records) {
  const events = [];
  for (const {event} of records) {
    if (!event) continue;
    const {seq,time,data,type} = event;
    if (type === 'tool/call' && ['alchemy_terminalSend','alchemy_terminalRead'].includes(data.name)) {
      let args = data.arguments;
      if (typeof args === 'string') {
        try {args = JSON.parse(args);} catch {args = {};}
      }
      events.push({seq,time,call:data.callId,send:data.name === 'alchemy_terminalSend',text:args?.text ?? ''});
    }
    if (type === 'tool/result') {
      const message = data.message;
      for (const part of message?.content ?? []) {
        if (part.type !== 'text') continue;
        let snapshot;
        try {snapshot = JSON.parse(part.text);} catch {continue;}
        if (typeof snapshot?.screen !== 'string' || typeof snapshot.id !== 'string') continue;
        events.push({seq,time,result:message.toolCallId ?? message.source?.callId,
          pty:snapshot.id,screen:snapshot.screen});
        break;
      }
    }
  }
  return events;
}

export function reviewEntries(events) {
  const results = new Map(events.filter(e => e.result).map(e => [e.result,e]));
  const byTerminal = new Map(), entries = [];
  for (const call of events.filter(e => e.call).sort((a,b) => a.seq-b.seq)) {
    const shot = results.get(call.call);
    // An input with no identifiable PTY breaks the association with earlier commands.
    if (call.send && !shot) byTerminal.clear();
    let entry = shot && byTerminal.get(shot.pty);
    if (call.send || !entry) {
      entry = {seq:call.seq,time:call.time,command:call.send ? call.text : undefined,shots:[]};
      entries.push(entry);
      if (shot) byTerminal.set(shot.pty,entry);
    }
    if (shot) entry.shots.push({...shot,submitted:call.send});
  }
  return entries.reverse();
}
