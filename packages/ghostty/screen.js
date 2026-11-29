import {Ghostty,Terminal,FitAddon} from 'ghostty-web';
import {theme,grid} from '../workbench/workbench-appearance.js';

let engine;
async function screen() {
  engine??=Ghostty.load().catch(error=>{engine=null;throw error;});
  const ghostty=await engine;
  return function mount(root,model,visible) {
    const viewport=document.createElement('div');
    Object.assign(viewport.style,{position:'absolute',inset:`${grid.insetY}px ${grid.insetRight}px ${grid.insetY}px ${grid.insetLeft}px`,overflow:'hidden',
      display:'flex',alignItems:'center'});
    const style=document.createElement('style');
    style.textContent=`
      .alchemy-ghostty-input, .alchemy-ghostty-input textarea { caret-color:transparent; }
      .alchemy-ghostty-input[data-typing], .alchemy-ghostty-input[data-typing] * { cursor:none !important; }
    `;
    const status=document.createElement('div');
    Object.assign(status.style,{position:'absolute',bottom:'6px',left:'6px',background:theme.background,color:theme.foreground});
    const label=document.createElement('span'),retry=document.createElement('button');
    retry.textContent='重新连接';retry.onclick=()=>model.refresh();
    status.append(label,retry);root.append(style,viewport,status);

    let term,fit,input,resizeTimer,requestedSize;
    let last=0,active=true,wasWritable=false;
    function openScreen(info) {
      input?.dispose();
      term?.dispose();
      // A new attachment has an authoritative snapshot. Bind the canvas, selection
      // and keyboard to the same new emulator at the snapshot's original dimensions.
      const surface=document.createElement('div');
      surface.className='alchemy-ghostty-input';
      Object.assign(surface.style,{position:'relative',width:'100%',height:'100%',overflow:'hidden'});
      surface.addEventListener('keydown',()=>surface.toggleAttribute('data-typing',true));
      surface.addEventListener('pointermove',()=>surface.removeAttribute('data-typing'));
      surface.addEventListener('pointerleave',()=>surface.removeAttribute('data-typing'));
      viewport.replaceChildren(surface);
      term=new Terminal({ghostty,cols:info.cols,rows:info.rows,
        fontFamily:grid.fontFamily,fontSize:grid.fontSize,
        scrollback:5000,cursorStyle:'bar',cursorBlink:false,theme});
      fit=new FitAddon();term.loadAddon(fit);term.open(surface);
      surface.setAttribute('aria-label','Ghostty 终端输入');
      input=term.onData(text=>{if(model.state.getSnapshot().writable) model.write(text);});
      requestedSize=undefined;
    }
    function requestSize() {
      const state=model.state.getSnapshot();
      if (!active || !fit || !visible.current || !state.writable || !state.environment ||
          !viewport.clientWidth || !viewport.clientHeight) return;
      const size=fit.proposeDimensions();
      if (!size) return;
      const cols=Math.min(size.cols,state.environment.maxCols),rows=Math.min(size.rows,state.environment.maxRows);
      if (cols<2 || rows<1 || (requestedSize?.cols===cols && requestedSize.rows===rows)) return;
      const pending=requestedSize && (requestedSize.cols!==state.info?.cols || requestedSize.rows!==state.info?.rows);
      requestedSize={cols,rows};
      if (pending || state.info?.cols!==cols || state.info?.rows!==rows) model.resize(cols,rows);
    }
    function scheduleSize() {
      // A sub-column drag still changes the painted grid when the PTY size stays put.
      if (term?.renderer) {
        term.renderer.viewportWidth=viewport.getBoundingClientRect().width;
        const rowHeight=term.renderer.getMetrics().height;
        const rows=Math.max(1,Math.floor(viewport.clientHeight/rowHeight));
        term.element.style.height=(rows*rowHeight)+'px';
      }
      clearTimeout(resizeTimer);
      resizeTimer=setTimeout(requestSize,60);
    }
    function render() {
      const state=model.state.getSnapshot(),packet=state.render;
      const fresh=packet && packet.revision>last;
      const snapshot=fresh && packet.frame.type==='snapshot';
      if (snapshot) openScreen(packet.frame.info);
      // PTY output and accepted geometry share one ordered stream. A local drag
      // requests a size; only the host's size event changes the text grid.
      if (term && state.info && (term.cols!==state.info.cols || term.rows!==state.info.rows))
        term.resize(state.info.cols,state.info.rows);
      if (fresh) {
        last=packet.revision;
        const acknowledge=()=>{if(active) model.acknowledge(packet.revision);};
        // A fresh WASM terminal can reuse cell storage. Clear the visible grid
        // before replaying a snapshot, which may omit its blank cells.
        if (term) term.write(snapshot?'\x1b[2J\x1b[H'+packet.frame.screen:packet.frame.data,acknowledge);
        else acknowledge(); // A remounted view can briefly expose the previous attachment's final frame.
      }
      if (snapshot || state.writable!==wasWritable) {
        if (!state.writable) requestedSize=undefined;
        scheduleSize();
        if (state.writable && visible.current) term?.focus();
      }
      wasWritable=state.writable;
      const message=state.error || state.info?.error || (state.issue==='missingTerminal'?'终端已关闭，请新建标签。':
        state.info?.state==='exited'?'进程已退出（'+state.info.exitCode+'）':
        state.phase==='connected'?(state.writable?'':'只读'):state.phase==='disconnected'?'连接已断开':'正在连接终端…');
      status.hidden=!message;label.textContent=message;retry.hidden=!['failed','disconnected'].includes(state.phase) || state.issue==='missingTerminal';
    }
    const observer=new ResizeObserver(scheduleSize);observer.observe(viewport);
    const off=model.state.subscribe(render);
    const unmount=model.mount();render();
    return ()=>{active=false;off();unmount();observer.disconnect();clearTimeout(resizeTimer);
      input?.dispose();term?.dispose();root.replaceChildren();};
  };
}
window.__ModuleLoader__.load({id:'@dsh-alchemy/ghostty',chunk:'client.screen.js',factory:()=>({screen})});
