import assert from 'node:assert/strict';
import test from 'node:test';
import {terminalEvents,reviewEntries} from '../editor/review-history.js';

test('review pairs paged tool calls by id, keeps PTYs separate and preserves observed screens', () => {
  const call = (seq,id,name,args) => ({event:{seq,time:seq,type:'tool/call',data:{callId:id,name,arguments:args}}});
  const result = (seq,id,pty,screen) => ({event:{seq,time:seq,type:'tool/result',data:{message:{toolCallId:id,
    content:[{type:'text',text:JSON.stringify({id:pty,screen})}]}}}});
  const older = [call(10,'a','alchemy_terminalSend','{"text":"echo red"}')];
  const later = [result(11,'a','one','previous prompt'),call(12,'b','alchemy_terminalRead',{}),result(13,'b','one','red'),
    call(14,'c','alchemy_terminalRead',{}),result(15,'c','two','unrelated screen'),call(16,'d','alchemy_terminalSend',{text:'date'}),
    call(17,'e','alchemy_terminalRead',{}),result(18,'e','one','a later screen'),call(19,'f','alchemy_edit',{text:'not terminal input'})];
  const entries = reviewEntries([...terminalEvents(later),...terminalEvents(older)]);
  assert.deepEqual(entries.map(e => e.seq),[17,16,14,10]);
  assert.deepEqual(entries.at(-1).shots.map(s=>[s.submitted,s.screen]),[[true,'previous prompt'],[false,'red']]);
  assert.equal(entries[1].command,'date');assert.deepEqual(entries[1].shots,[]);
});
