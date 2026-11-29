// Bundled into each client. DSH owns the tab, pane sizing and session lifetime.
export function registerPanel({id, kind, title, order, className, mount, css}) {
  window.__ModuleLoader__.load({id, factory(require) {
    const React = require('react');
    return {inject:['slots','sidebarRightTabs','sidebarRight','connection'], apply(ctx) {
      function Panel({sessionId}) {
        const root = React.useRef(null);
        React.useEffect(() => {
          async function request(operation, args = {}) {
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
          function openReference(address) {
            const pane=root.current.closest('[data-dockkit-pane]');
            const session=pane?.closest('[data-sidebar-right-session]');
            const other=[...(session?.querySelectorAll('[data-dockkit-pane]')??[])]
              .find(el=>el!==pane && el.getBoundingClientRect().width>0);
            ctx.sidebarRight.openResource(address,other?{paneId:other.dataset.dockkitPane}:{preferNewPane:true});
          }
          return mount(root.current, sessionId, request, openReference);
        }, [sessionId]);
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
