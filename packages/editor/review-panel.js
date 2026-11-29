import {EditorState} from '@codemirror/state';
import {EditorView,Decoration,MatchDecorator,ViewPlugin,lineNumbers} from '@codemirror/view';
import {wideCharacterSpacing} from '../workbench/workbench-text.js';
import {surfaceProperties} from '../workbench/workbench-appearance.js';
import {reviewEntries,terminalEvents} from './review-history.js';
import css from './review.css';

const reviewKind = 'alchemy-review';

export function registerReviewPanel(ctx, request, React) {
  ctx.inject(['locale'], scope => {
    const label = (en,zh) => scope.locale.resolveText({en,zh});
    const title = () => label('Experiment review','实验复核');
    const h = React.createElement;
    function Output({text}) {
      const node = React.useRef(null);
      React.useEffect(() => {
        const view = new EditorView({parent:node.current,state:EditorState.create({doc:text,extensions:[
          EditorState.readOnly.of(true),EditorView.editable.of(false),lineNumbers(),EditorView.lineWrapping,
          wideCharacterSpacing({Decoration,MatchDecorator,ViewPlugin}),
          EditorView.editorAttributes.of({class:'alchemy-text-view'}),
          EditorView.contentAttributes.of({tabindex:'0','aria-label':label('Recorded output','记录的输出')})
        ]})});
        return () => view.destroy();
      },[text]);
      return h('div',{className:'alchemy-review-output',ref:node});
    }
    function Body({sessionId}) {
      const [generation,reload] = React.useReducer(n => n+1,0);
      const [history,setHistory] = React.useState([]);
      const [files,setFiles] = React.useState([]);
      const [picked,pick] = React.useState('');
      const [shotSeq,pickShot] = React.useState(0);
      const [fileText,setFileText] = React.useState(null);
      const [historyError,setHistoryError] = React.useState('');
      const [fileError,setFileError] = React.useState('');
      const [loading,setLoading] = React.useState(true);
      const [hasMore,setHasMore] = React.useState(false);
      const nextPage = React.useRef(null);

      React.useEffect(() => {
        let closed = false, busy = false, cursor, beforeSeq;
        const events = new Map();
        setHistory([]);setFiles([]);setHistoryError('');setFileError('');setHasMore(false);
        request(sessionId,'files').then(({code}) => {
          if (!closed) setFiles(code.map(e=>e.file).filter(f =>
            f.startsWith('review/') && /\.(?:txt|log)$/i.test(f)).sort());
        }).catch(e => {if (!closed) setFileError(e.message);});
        async function load() {
          if (busy || closed) return;
          busy = true;setLoading(true);setHistoryError('');
          try {
            const previousSize = events.size;
            let more;
            do {
              const response = await ctx.connection.rpc.call('/api','session/events',{args:{request:{
                address:{kind:'session',sessionId},maxMessages:16,
                ...(beforeSeq !== undefined && {beforeSeq,throughSeq:cursor})
              }}});
              if (closed) return;
              if (!response?.ok) throw new Error(response?.error?.message || label('History unavailable','无法读取会话历史'));
              const page = response.value;
              cursor ??= page.cursor;
              const first = page.records.find(r=>Number.isSafeInteger(r.event?.seq))?.event.seq;
              more = page.hasMore && first !== undefined;
              if (more && beforeSeq !== undefined && first >= beforeSeq) throw new Error(label('History cursor stalled','无法读取更早的记录'));
              beforeSeq = first;
              for (const event of terminalEvents(page.records)) events.set(event.seq,event);
              const entries = reviewEntries([...events.values()]);
              setHistory(entries);setHasMore(more);
              if (entries.length && events.size > previousSize) break;
            } while (more && !closed);
          } catch(e) {if (!closed) setHistoryError(e.message);}
          finally {busy=false;if (!closed) setLoading(false);}
        }
        nextPage.current=load;load();
        return () => {closed=true;nextPage.current=null;};
      },[sessionId,generation]);
      const file = picked.startsWith('file:') && files.includes(picked.slice(5)) ? picked.slice(5) : null;
      const entry = history.find(e => 'event:'+e.seq === picked) ?? history[0];
      const selected = file ? picked : entry ? 'event:'+entry.seq : files.length ? 'file:'+files[0] : '';
      const log = selected.startsWith('file:') ? selected.slice(5) : null;
      React.useEffect(() => {
        let closed=false;
        setFileText(null);
        if (log) request(sessionId,'editor',{file:log}).then(({source}) => {
          if (!closed) setFileText({log,text:source});
        }).catch(e => {if (!closed) setFileText({log,error:e.message});});
        return () => {closed=true;};
      },[sessionId,generation,log]);
      const stamp = ms => new Date(ms).toLocaleString();
      const shot = entry?.shots.find(s=>s.seq===shotSeq) ?? entry?.shots.at(-1);
      const option = (value,text) => h('option',{key:value,value},text);
      const list = label('Evidence','实验记录'), screens = label('Saved screen','终端画面');
      const text = log ? (fileText?.log===log ? fileText.text : undefined) : shot?.screen;
      return h('section',{className:'alchemy-review alchemy-workbench',style:surfaceProperties,'aria-label':title()},
        h('div',{className:'alchemy-review-controls'},
          h('label',null,list,h('select',{value:selected,disabled:!selected,onChange:e=>{pick(e.target.value);pickShot(0);}},
            history.length>0 && h('optgroup',{label:label('Shared terminal activity','共享终端记录')},history.map(e=>
              option('event:'+e.seq,'#'+e.seq+' · '+(e.command ?? screens).replace(/\s+/g,' ').slice(0,120)))),
            files.length>0 && h('optgroup',{label:label('Saved session logs','会话保存的日志')},files.map(f=>option('file:'+f,f))))),
          h('button',{type:'button',onClick:reload},label('Refresh','刷新')),
          hasMore && h('button',{type:'button',disabled:loading,onClick:()=>nextPage.current?.()},label('Earlier records','更早记录'))),
        (historyError || fileError || (log && fileText?.log===log && fileText.error)) &&
          h('div',{role:'alert'},[historyError,fileError,log && fileText?.error].filter(Boolean).join(' · ')),
        !log && entry?.command!==undefined && h('pre',{className:'alchemy-review-command alchemy-mono'},entry.command),
        !log && shot && h('label',{className:'alchemy-review-shots'},screens,h('select',{value:shot.seq,onChange:e=>pickShot(Number(e.target.value))},
          entry.shots.map(s=>option(s.seq,'#'+s.seq+' · '+stamp(s.time)+' · '+
            (s.submitted ? label('At input','提交输入时') : label('Read from PTY','读取终端时')))))),
        text !== undefined ? h(Output,{text}) : h('p',{role:'status'},loading || (log && !fileText) ?
          label('Loading…','正在读取…') : selected ? label('No saved screen for this input.','这次输入没有保存终端画面。') :
          label('No terminal records or saved logs in this session yet.','此会话还没有终端工具记录或已保存的日志。')));
    }
    const id = '@dsh-alchemy/editor/review';
    scope.effect(() => {
      const style=document.createElement('style');style.textContent=css;document.head.append(style);
      return () => style.remove();
    });
    scope.effect(() => ctx.sidebarRightTabs.register({id,kind:reviewKind,multiple:false,title,guide:[]}));
    for (const [slot,component] of [['sidebar.right.pane.tab',Body],['sidebar.right.pane.tab.title',title]]) {
      scope.effect(() => ctx.slots.inject(slot,() => ctx.slots.register({name:slot,key:id},component)));
    }
  });
}
