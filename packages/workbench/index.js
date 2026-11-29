import {existsSync} from 'node:fs';
import {defineTool} from '@deepseek-ai/dsh-tools';
import {Remote,TypertRemoteService} from '@deepseek-ai/dsh-typert-protocol';
import {files,sessionDirectory} from './files.js';
import {SharedTerminals} from './terminal.js';

export const name = 'alchemy-workbench';
export const inject = ['tools','systemPrompt','sessionController','terminalController'];
const initializers = [];
const string = (description,required=true)=>({type:'string',description,...(required ? {required:true} : {})});
const file = string('Path relative to this session directory.');
const revision = string('Current revision from alchemy_read.');
const tools = [
  ['files','List editable session files and the directory shared with Ghostty.',{}],
  ['create','Create a new session file and select it in the editor.',{file,source:string('Initial text.',false)}],
  ['openFile','Select a session file in the shared editor.',{file}],
  ['read','Read the selected document or a named file and its revision.',{file:string('Session-relative file; defaults to the selected file.',false)}],
  ['write','Save the full document against the revision you read.',{file,revision,source:string('New full text.')}],
  ['edit','Replace one unique passage in the shared file.',{file,revision,before:string('Exact unique old text.'),after:string('Replacement.')}],
  ['terminalRead','Read the recent screen of the shared Ghostty terminal.',{}],
  ['terminalSend','Type into the same shell as the human. Read the screen again for later output.',
    {text:string('Literal input.'),enter:{type:'boolean',description:'Append Enter, default true.'}}]
];

function available(agent) {
  return !!agent?.id && agent.id === agent.session?.header?.id && !!agent.session.header.cwd;
}

const selections = new WeakMap();

async function dispatch(terminals,agent,request,signal) {
  if (!available(agent)) throw new Error('Open a workspace session.');
  const cwd = agent.session.header.cwd;
  const policy = agent.ctx.get('sandboxPolicy').resolve({session:agent.session});
  const writable = policy.mode === 'workspace-write' || policy.mode === 'danger-full-access';
  if (['terminalRead','terminalSend','terminalOpen'].includes(request.operation)) {
    const directory = sessionDirectory(cwd,agent.id,writable);
    if (!existsSync(directory)) throw new Error('Use Workspace Write to initialize this session directory before opening Ghostty.');
    if (request.operation === 'terminalOpen') return {id:await terminals.open(agent,signal,directory)};
    return terminals.use(agent,request,signal,directory);
  }
  if (!selections.has(agent)) selections.set(agent,{});
  return files(cwd,agent.id,request,writable,selections.get(agent));
}

const uiOperations = new Set(['files','editor','create','openFile','write','terminalOpen']);
class WorkbenchRemote extends TypertRemoteService {
  constructor(ctx,terminals) {
    super(ctx,'alchemy');
    for (const init of initializers) init.call(this);
    this.sessions=ctx.sessionController;
    this.terminals=terminals;
  }
  async call(request) {
    try {
      if (!uiOperations.has(request.operation)) throw new Error('Unknown panel operation.');
      const {agent,error}=await this.sessions.resolveAgent(request.sessionId);
      if (!agent || agent.id!==request.sessionId) throw error ?? new Error('Session unavailable.');
      return {ok:true,data:await dispatch(this.terminals,agent,request,AbortSignal.timeout(15000))};
    } catch (e) { return {ok:false,code:e.code ?? 'WORKBENCH_ERROR',message:e.message}; }
  }
}
Remote({name:'call',resources:{session:request=>[request?.sessionId]}})(WorkbenchRemote.prototype.call,{
  kind:'method',name:'call',static:false,private:false,addInitializer:init=>initializers.push(init)
});

export function apply(ctx) {
  const terminals=new SharedTerminals(ctx.terminalController);
  new WorkbenchRemote(ctx,terminals);
  for (const [operation,description,parameters] of tools) {
    ctx.tools.register(defineTool({name:'alchemy_'+operation,description,parameters,
      output:{schema:{type:'object',additionalProperties:true},render:(_,value)=>[{type:'text',text:JSON.stringify(value)}]},
      execute:(args,exec)=>dispatch(terminals,exec.agent,{...args,operation},exec.signal)
    }),{when:({agent})=>available(agent)});
  }
  ctx.on('agent/created',({agent})=>{
    if (available(agent)) agent.ctx.systemPrompt.section({name:'alchemy',order:1200,interpolate:false,
      text:[
        'Work with the user on the question they want to understand, using their material and language. Follow the role they ask you to take.',
        'You can read a passage together, compare explanations, or try a change and inspect the result. Use the shared files and Ghostty shell when they help.',
        'Use alchemy_create, alchemy_read, alchemy_edit and alchemy_write for session files. Use alchemy_terminalSend and alchemy_terminalRead to work in the same shell as the user.',
        'When a finding is worth keeping, you can record the evidence and open questions together in notes.md.',
        'If the user asks you to be the student, give your prediction and reasoning before the experiment, compare them with the observed result, and try a fresh case.'
      ].join(' ')});
  });
}
