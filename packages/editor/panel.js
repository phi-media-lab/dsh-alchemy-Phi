import {Decoration,MatchDecorator,ViewPlugin,EditorView,keymap,lineNumbers,highlightActiveLineGutter,drawSelection} from '@codemirror/view';
import {EditorState,Transaction} from '@codemirror/state';
import {defaultKeymap,history,historyKeymap,indentWithTab} from '@codemirror/commands';
import {python,pythonLanguage} from '@codemirror/lang-python';
import {javascript} from '@codemirror/lang-javascript';
import {markdown} from '@codemirror/lang-markdown';
import {json,jsonLanguage} from '@codemirror/lang-json';
import {StreamLanguage,syntaxHighlighting,HighlightStyle,bracketMatching} from '@codemirror/language';
import {shell} from '@codemirror/legacy-modes/mode/shell';
import {cpp} from '@codemirror/lang-cpp';
import {tags} from '@lezer/highlight';
import {registerPanel} from '../workbench/sidebar.js';
import css from './panel.css';
import textCss from '../workbench/workbench-text.css';
import {surfaceProperties} from '../workbench/workbench-appearance.js';
import {wideCharacterSpacing} from '../workbench/workbench-text.js';
import {fileExplorer} from './file-explorer.js';
import {registerSessionMenu} from './session-menu.js';
import {registerReviewPanel} from './review-panel.js';
import {minimap} from './minimap.js';
import iconCss from './material-icons.css';

// Cursor Oled 1600nits, mapped from VS Code's TextMate scopes to Lezer tags.
const functions=[tags.function(tags.variableName),tags.function(tags.propertyName)];
const colors=HighlightStyle.define([
  {tag:tags.comment,color:'#6d6d6d',fontStyle:'italic'},
  {tag:tags.keyword,color:'#83d6c5'},
  {tag:[tags.bool,tags.null,tags.modifier,tags.standard(tags.typeName)],color:'#82d2ce'},
  {tag:[tags.typeName,tags.namespace,tags.standard(tags.variableName)],color:'#efb080'},
  {tag:tags.className,color:'#87c3ff'},
  {tag:tags.propertyName,color:'#aa9bf5'},
  {tag:[...functions,tags.number],color:'#ebc88d'},
  {tag:[tags.string,tags.monospace],color:'#e394dc'},
  {tag:[tags.macroName,tags.processingInstruction],color:'#a8cc7c'},
  {tag:tags.strong,color:'#f8c762',fontWeight:'bold'},
  {tag:tags.emphasis,color:'#83d6c5',fontStyle:'italic'},
  {tag:tags.heading,fontWeight:'bold'},
  {tag:tags.quote,color:'#6d6d6d'},
  {tag:tags.url,color:'#83d6c5',textDecoration:'underline'},
  {tag:tags.link,color:'#aaa0fa'}
]);
const pythonColors=HighlightStyle.define([
  {tag:functions,color:'#aaa0fa'},
  {tag:[tags.controlKeyword,tags.moduleKeyword],fontStyle:'italic'}
],{scope:pythonLanguage});
const jsonColors=HighlightStyle.define([
  {tag:tags.propertyName,color:'#82d2ce'}
],{scope:jsonLanguage});

function language(file) {
  const ext=file.split('.').pop().toLowerCase();
  if (ext==='py') return python();
  if (['js','mjs','cjs','jsx','ts','tsx'].includes(ext))
    return javascript({typescript:ext.startsWith('ts'),jsx:ext.endsWith('x')});
  if (ext==='json') return json();
  if (ext==='md') return markdown();
  if (['sh','bash','zsh'].includes(ext)) return StreamLanguage.define(shell);
  if (['cpp','c','cc','h','hpp','cu','cuh'].includes(ext)) return cpp();
  return [];
}

function mount(root,sessionId,request,openReference) {
  for (const [key,value] of Object.entries(surfaceProperties)) root.style.setProperty(key,value);
  const draftKey=()=> 'alchemy:code:'+sessionId + ':' + (base?.file || '');
  let base, remote, conflictDialog, errorBox, timer, pending, nextFile, requestedSave;
  let writingSource=null;
  let closed=false, replacing=false, lastEdit=0;
  const views=new Map();
  const explorer=fileExplorer(root,sessionId,{
    saveFile:saveNow,
    async newFile() {
      const file=window.prompt('New file / 新建文件');
      if (!file) return;
      try {
        await request('create',{file,source:''});
        await listFiles();
        nextFile={file,focus:true};
        sync();
      } catch(error) {warn(error.message);}
    },
    open(file,pin) {
      if(pin)explorer.pin(file);
      nextFile={file,focus:pin};sync();
    },
    openImage(file) {
      openReference('dsh-resource://file/session/'+encodeURIComponent(sessionId)+'/'+file.split('/').map(encodeURIComponent).join('/'));
    }
  });
  const extensions=[
    EditorView.editorAttributes.of({class:'alchemy-text-view'}),
    wideCharacterSpacing({Decoration,MatchDecorator,ViewPlugin}),
    lineNumbers(),highlightActiveLineGutter(),EditorView.lineWrapping,history(),drawSelection(),bracketMatching(),
    syntaxHighlighting(pythonColors),syntaxHighlighting(jsonColors),syntaxHighlighting(colors),
    minimap([pythonColors,jsonColors,colors]),
    EditorView.theme({},{dark:true}),keymap.of([indentWithTab,...defaultKeymap,...historyKeymap]),
    EditorView.contentAttributes.of({spellcheck:'false'}),
    EditorView.updateListener.of(update=>{
      if (!update.docChanged || replacing || !base) return;
      lastEdit=Date.now();
      explorer.pin(base.file);
      explorer.setSaveState(storeDraft()?'dirty':'ready');
      clearTimeout(timer);
      timer=setTimeout(sync,350);
    })
  ];
  const editor=new EditorView({parent:explorer.body,state:EditorState.create({extensions})});
  editor.dom.inert=true;
  const code=()=>editor.state.doc.toString();
  function draft() {
    try {return JSON.parse(localStorage.getItem(draftKey()));} catch {return null;}
  }
  function storeDraft() {
    const source=code(),dirty=source!==base.source || (writingSource!==null && source!==writingSource);
    try {
      if (dirty) localStorage.setItem(draftKey(),JSON.stringify({revision:base.revision,source}));
      else localStorage.removeItem(draftKey());
    } catch {}
    return dirty;
  }
  function replace(source) {
    if (code()===source) return;
    replacing=true;
    try {
      editor.dispatch({changes:{from:0,to:editor.state.doc.length,insert:source},
        annotations:Transaction.addToHistory.of(false)});
    } finally {replacing=false;}
  }
  function warn(message) {
    if (closed) return;
    if (!message) {errorBox?.remove();errorBox=null;return;}
    if (!errorBox) {
      errorBox=document.createElement('p');errorBox.className='error';errorBox.setAttribute('role','alert');root.append(errorBox);
    }
    errorBox.textContent=message;
  }
  function conflict(state) {
    remote=state;
    explorer.setSaveState('conflict');
    if (!conflictDialog) {
      conflictDialog=document.createElement('dialog');
      conflictDialog.setAttribute('aria-label','代码版本冲突');
      conflictDialog.innerHTML='<strong>代码已在会话中修改，你的草稿已保留。</strong><details><summary>查看已保存版本</summary><pre></pre></details><button>载入已保存版本</button><button>保存我的草稿</button>';
      const [take,keep]=conflictDialog.querySelectorAll('button');
      const resolve=useRemote=>{
        base=remote;
        if (useRemote) replace(base.source);
        remote=null;
        conflictDialog.close();conflictDialog.remove();conflictDialog=null;
        explorer.setSaveState(storeDraft()?'dirty':'saved');lastEdit=0;sync();editor.focus();
      };
      take.onclick=()=>resolve(true);
      keep.onclick=()=>resolve(false);
      conflictDialog.oncancel=event=>event.preventDefault();
      root.append(conflictDialog);conflictDialog.showModal();
    }
    conflictDialog.querySelector('pre').textContent=state.source;
  }
  function accept(state) {
    if (!base || base.file!==state.file) {
      if(base && explorer.isPinned(base.file))
        views.set(base.file,{state:editor.state,scroll:editor.scrollSnapshot()});
      conflictDialog?.remove();conflictDialog=null;remote=null;
      base=state;
      const saved=draft();
      const cached=views.get(state.file);
      const restore=cached?.state.doc.toString()===state.source;
      views.delete(state.file);
      editor.setState(restore ? cached.state : EditorState.create({doc:state.source,extensions:[extensions,language(state.file),
        EditorView.contentAttributes.of({'aria-label':'编辑器 · '+state.file.split('/').pop(),title:state.file})]}));
      if(restore)editor.dispatch({effects:cached.scroll});
      else editor.scrollDOM.scrollTop=0;
      editor.dom.inert=false;
      explorer.select(state.file);
      explorer.setSaveState('ready');
      if (typeof saved?.source==='string' && saved.source!==state.source) {
        explorer.pin(state.file);
        replace(saved.source);
        explorer.setSaveState('dirty');
        if (saved.revision!==state.revision) {conflict(state);return;}
      }
    } else if (remote || (state.revision!==base.revision && code()!==base.source && code()!==state.source)) {
      conflict(state);return;
    } else if (state.revision!==base.revision) {
      base=state;replace(state.source);
      explorer.setSaveState('saved');
    }
    storeDraft();
  }
  async function writeCurrent() {
    writingSource=code();
    explorer.setSaveState('saving');
    try {base=await request('write',{file:base.file,revision:base.revision,source:writingSource});}
    finally {writingSource=null;}
    if (!closed) explorer.setSaveState(storeDraft()?'dirty':'saved');
  }
  async function reconcile(navigation,manual) {
    const file=navigation?.file;
    const manualFile=manual?base.file:null;
    let saving=false;
    try {
      if (base && !remote && code()!==base.source && (manual || file || Date.now()-lastEdit>=300)) {
        saving=true;
        await writeCurrent();
        saving=false;
        if (closed) return;
        if (!file) {warn('');return;}
      } else if (manual && !file && !remote) {
        saving=true;
        explorer.setSaveState('saving');
      }
      if (file && base?.file!==file) await request('openFile',{file});
      if (!closed) {
        const current=await request('editor',remote || (manual && !file)?{file:base.file}:{});
        saving=false;
        if (closed) return;
        // A session can select another file while a read is in flight.
        // Finish the old file's revision-checked save before replacing its buffer.
        if (base && current.file!==base.file && code()!==base.source) {
          saving=true;
          await writeCurrent();
          saving=false;
          if (closed || code()!==base.source) return;
        }
        accept(current);
        if (current.file===manualFile && !remote) explorer.setSaveState(code()===base.source?'saved':'dirty');
        if(navigation?.focus && !nextFile && current.file===file && !remote) editor.focus();
      }
      warn('');
    } catch(error) {
      if (closed) return;
      if (saving) explorer.setSaveState('error');
      if (error.code!=='CONFLICT') {warn((saving?'保存失败。':'')+error.message);return;}
      try {
        const current=await request('editor',{file:base.file});
        if (!closed) {accept(current);if(!remote && code()===base.source)explorer.setSaveState('saved');}
      }
      catch (readError) {warn(readError.message);}
    }
  }
  function sync() {
    if (pending || closed) return;
    const navigation=nextFile;nextFile=null;
    const manual=!!base && requestedSave===base.file;
    requestedSave=null;
    pending=reconcile(navigation,manual).finally(()=>{pending=null;if(nextFile || requestedSave)sync();});
  }
  function saveNow() {
    if (!base || closed || remote) return;
    clearTimeout(timer);requestedSave=base.file;sync();
  }
  function saveShortcut(event) {
    if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && !event.isComposing && event.key.toLowerCase()==='s') {
      event.preventDefault();event.stopPropagation();saveNow();
    }
  }
  root.addEventListener('keydown',saveShortcut,true);
  let listing=false;
  async function listFiles() {
    if(closed || listing)return;
    listing=true;
    try {const data=await request('files');if(!closed)explorer.update(data);}
    catch(error){if(!closed)warn(error.message);}
    finally{listing=false;}
  }
  sync();
  listFiles();
  const poll=setInterval(sync,700);
  const filePoll=setInterval(listFiles,4000);
  function destroy() {
    closed=true;clearInterval(poll);clearInterval(filePoll);clearTimeout(timer);
    root.removeEventListener('keydown',saveShortcut,true);
    const source=code();
    // A tab may close between the final keystroke and its debounce timer.
    // The draft remains recoverable if another writer wins this compare-and-save.
    if (base && !remote && (source!==base.source || writingSource!==null)) {
      Promise.resolve(pending).then(async()=>{
        if (source!==base.source) await request('write',{file:base.file,revision:base.revision,source});
        if (draft()?.source===source) localStorage.removeItem(draftKey());
      }).catch(()=>{});
    }
    conflictDialog?.remove();errorBox?.remove();editor.destroy();explorer.destroy();
  }
  return {destroy,navigate(params) {if (params?.pickFile) explorer.pickFile();}};
}

registerPanel({id:'@dsh-alchemy/editor',kind:'alchemy-editor',title:navigator.language.toLowerCase().startsWith('zh')?'编辑器':'Editor',
  order:1,className:'alchemy-editor alchemy-workbench',setup(ctx,request,React) {
    registerReviewPanel(ctx,request,React);registerSessionMenu(ctx,request);
  },mount,css:textCss+iconCss+css});
