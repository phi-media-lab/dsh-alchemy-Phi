// Bundled into each client. DSH owns the tab, pane sizing and session lifetime.
export function registerPanel({id, kind, title, order, className, mount, css, setup}) {
  window.__ModuleLoader__.load({id, factory(require) {
    const React = require('react');
    return {inject:['slots','sidebarRightTabs','sidebarRight','connection'], apply(ctx) {
      async function request(sessionId, operation, args = {}) {
        const response = await ctx.connection.rpc.call('/api','alchemy/call', {
          args:{request:{sessionId, operation, ...args}}
        });
        if (!response?.ok || !response.value?.ok) {
          throw Object.assign(new Error(response?.value?.message || response?.error?.message || '无法连接实验会话'), {
            code:response?.value?.code
          });
        }
        return response.value.data;
      }
      setup?.(ctx, request, React);
      function Panel({sessionId,useTabInfo}) {
        const {tab} = useTabInfo();
        const panel = React.useRef(null);
        const root = React.useRef(null);
        React.useEffect(() => {
          function openReference(address) {
            const pane=root.current.closest('[data-dockkit-pane]');
            const session=pane?.closest('[data-sidebar-right-session]');
            const other=[...(session?.querySelectorAll('[data-dockkit-pane]')??[])]
              .find(el=>el!==pane && el.getBoundingClientRect().width>0);
            ctx.sidebarRight.openResource(address,other?{paneId:other.dataset.dockkitPane}:{preferNewPane:true});
          }
          panel.current = mount(root.current, sessionId, request.bind(null,sessionId), openReference);
          return () => { panel.current.destroy(); panel.current = null; };
        }, [sessionId]);
        React.useEffect(() => {
          panel.current?.navigate(tab.navigation.params);
        }, [sessionId,tab.navigation.revision]);
        return React.createElement('div',{ref:root,className});
      }
      ctx.effect(() => {
        const style = document.createElement('style');
        style.textContent = css;
        document.head.append(style);
        return () => style.remove();
      });
      ctx.effect(() => ctx.sidebarRightTabs.register({
        id, kind, title:() => title, guide:[{id:kind,order,title:() => title}]
      }));
      for (const [slot,component] of [['sidebar.right.pane.tab',Panel],['sidebar.right.pane.tab.title',() => title]]) {
        ctx.effect(() => ctx.slots.inject(slot, () => ctx.slots.register({name:slot,key:id},component)));
      }
    }};
  }});
}
