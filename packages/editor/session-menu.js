const editor = 'alchemy-editor';
const terminal = 'alchemy-ghostty';
const review = 'alchemy-review';
const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

function dockPanes(sessionId) {
  return [...document.querySelectorAll('[data-dockkit-pane]')]
    .filter(pane => pane.closest('[data-sidebar-right-session]')?.dataset.sidebarRightSession === sessionId &&
      pane.getBoundingClientRect().width > 0)
    .sort((a,b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
}

function pair(side, sessionId, panes, companion) {
  const tabs = side.openTabs.getSnapshot().filter(tab => tab.sessionId === sessionId);
  const companionTab = tabs.find(tab => tab.kind === companion);
  // Reuse the companion tab in its current pane, preserving a live Ghostty PTY.
  function paneOf(tab) {
    return tab && panes.find(pane => pane.querySelector(
      '[data-dockkit-tab="' + CSS.escape(tab.tabId) + '"]'))?.dataset.dockkitPane;
  }
  const companionPane = paneOf(companionTab);
  const editorTab = tabs.find(tab => tab.kind === editor);
  const previousEditorPane = paneOf(editorTab);
  const first = panes[0].dataset.dockkitPane;
  const second = panes[1]?.dataset.dockkitPane ?? side.split(first);
  const editorPane = companionPane === first ? second ?? first :
    companionPane ? first : previousEditorPane ?? first;
  const otherPane = editorPane === first ? second ?? first : first;
  side.openTab(editor, {paneId:editorPane});
  // After widening a one-pane layout, retire the old editor view only after the new one opens.
  if (previousEditorPane && previousEditorPane !== editorPane) side.close(editorTab.tabId);
  if (companionTab) side.focus(companionTab.tabId);
  else side.openTab(companion, {paneId:otherPane});
  return Boolean(second);
}

export function registerSessionMenu(ctx, request) {
  ctx.inject(['contextMenus','uiWorkspace','workspaces','locale'], scope => {
    const side = ctx.sidebarRight;
    const label = (en, zh) => scope.locale.resolveText({en, zh});

    async function open(sessionId, action) {
      scope.uiWorkspace.openSession(sessionId);
      // Selection is published before React mounts the selected session's sidebar store.
      await frame();
      await frame();
      if (side.mounted.getSnapshot() !== sessionId) return;
      if (!side.isExpanded()) side.toggleExpanded();
      if (action === 'review' || action === 'notes') {
        await request(sessionId,'openFile',{file:'notes.md'});
        if (side.mounted.getSnapshot() !== sessionId) return;
      }
      if (action === 'pair' || action === 'review') {
        const companion = action === 'review' ? review : terminal;
        // A floating workbench tab must rejoin the dock before the two panes are placed.
        for (const floating of document.querySelectorAll('[data-dockkit-float]')) {
          const target = side.focusedTarget(floating);
          if (target?.sessionId !== sessionId) continue;
          const tab = side.openTabs.getSnapshot().find(t => t.sessionId === sessionId && t.tabId === target.tabId);
          if (tab?.kind === editor || tab?.kind === companion) side.dock(target.paneId);
        }
        let panes;
        const deadline = performance.now() + 3000;
        do {
          await frame();
          if (side.mounted.getSnapshot() !== sessionId) return;
          panes = dockPanes(sessionId);
        } while (!panes.length && performance.now() < deadline);
        if (!panes.length) throw new Error(label('Could not open the session sidebar.', '无法打开会话侧栏。'));
        if (!pair(side,sessionId,panes,companion)) scope.contextMenus.notify(label(
          'Opened as tabs. Widen the sidebar to split it.', '已在同一栏打开两个标签。拉宽侧栏后可再选一次以分栏。'),true);
        return;
      }
      const tab = side.openTabs.getSnapshot().find(t => t.sessionId === sessionId && t.kind === editor);
      // Naming an existing editor as the replacement reveals it in its own pane (docked or floating).
      side.openTab(editor,{
        ...(tab && {replaceTab:tab.tabId}),
        ...(action === 'files' && {params:{pickFile:true}})
      });
    }

    function actions(sessionId) {
      const children = [];
      if (ctx.sidebarRightTabs.get(terminal)) children.push({
        id:'pair', label:label('Editor + Ghostty','编辑器 + Ghostty'), run:() => open(sessionId,'pair')
      });
      children.push(
        {id:'files', label:label('Open session file…','打开会话文件…'), run:() => open(sessionId,'files')},
        {id:'notes', label:label('Session notes','会话笔记'), run:() => open(sessionId,'notes')}
      );
      return [{id:'workbench',label:'DSH Alchemy',children},
        {id:'review',label:label('Experiment review','实验复核'),run:()=>open(sessionId,'review')}];
    }

    scope.effect(() => scope.contextMenus.register({
      id:'alchemy.session', target:'session', order:20, observe:() => [scope.workspaces.list],
      resolve:({sessionId}) => {
        const {items,archivedSessionIds} = scope.workspaces.list.getSnapshot();
        return !archivedSessionIds.includes(sessionId) && items.some(w => w.sessionIds.includes(sessionId))
          ? actions(sessionId) : [];
      }
    }));
    // DSH exposes blank sessions through their workspace header's menu.
    scope.effect(() => scope.contextMenus.register({
      id:'alchemy.workspace', target:'workspace', order:20,
      resolve:({workspaceId}) => {
        const id = side.mounted.getSnapshot();
        const workspace = scope.workspaces.list.getSnapshot().items.find(w => w.workspaceId === workspaceId);
        return workspace?.sessionIds.includes(id) ? actions(id) : [];
      }
    }));
  });
}
