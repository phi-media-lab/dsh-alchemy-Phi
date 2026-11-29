import {theme,surfaceProperties} from '../workbench/workbench-appearance.js';

const id = '@dsh-alchemy/ghostty';
const kind = 'alchemy-ghostty';
window.__ModuleLoader__.load({id,factory(require) {
  const React = require('react');
  const {ClientTerminals} = require('@deepseek-ai/dsh-api-terminal-controller');
  return {inject:['slots','sidebarRight','sidebarRightTabs','connection','remote','remote.terminal'],apply(ctx) {
    const side = ctx.sidebarRight;
    const controller = new ClientTerminals(ctx.isolate('webTerminals'),ctx.remote.terminal);
    ctx.effect(()=>{
      const sync = ()=>controller.retainTabs(side.openTabs.getSnapshot().filter(tab=>tab.kind===kind));
      const off=side.openTabs.subscribe(sync);
      sync();
      return ()=>{off();controller.retainTabs([]);};
    });
    function Body({sessionId,useTabInfo}) {
      const {tab}=useTabInfo();
      const element=React.useRef(null);
      const visible=React.useRef(tab.visible);
      visible.current=tab.visible;
      const [error,setError]=React.useState('');
      React.useEffect(()=>{
        let disposed=false,stop;
        async function attach() {
          const response=await ctx.connection.rpc.call('/api','alchemy/call',{args:{request:{sessionId,operation:'terminalOpen'}}});
          if (!response?.value?.ok) throw new Error(response?.value?.message || response?.error?.message || 'Could not open the shared terminal.');
          const terminalId=response.value.data.id;
          await controller.recover(sessionId,true);
          const {screen}=await require.async('./client.screen.js');
          const mount=await screen();
          if (disposed) return;
          const model=controller.view(sessionId,tab.id,tab.navigation.address,terminalId);
          stop=mount(element.current,model,visible);
        }
        setError('');
        attach().catch(e=>{if(!disposed)setError(e.message);});
        return ()=>{disposed=true;stop?.();};
      },[sessionId,tab.id]);
      return React.createElement('div',{ref:element,className:'alchemy-ghostty alchemy-workbench',
        style:{...surfaceProperties,height:'100%',width:'100%',minHeight:0,position:'relative',overflow:'hidden',
          background:theme.background,color:theme.foreground}},error || null);
    }
    ctx.effect(()=>side.registerCloseHandler(kind,(session,tab)=>controller.close(session,tab.id,tab.contentId)));
    ctx.effect(()=>ctx.sidebarRightTabs.register({id,kind,multiple:false,title:()=>'Ghostty',
      guide:[{id:kind,order:2,title:()=>'Ghostty'}]}));
    for(const [slot,component] of [['sidebar.right.pane.tab',Body],['sidebar.right.pane.tab.title',()=>'Ghostty']])
      ctx.effect(()=>ctx.slots.inject(slot,()=>ctx.slots.register({name:slot,key:id},component)));
  }};
}});
