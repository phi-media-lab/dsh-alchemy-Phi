import assert from 'node:assert/strict';
import test from 'node:test';
import {registerSessionMenu} from '../editor/session-menu.js';

test('session actions stay bound to the clicked row and workspace actions stay within their workspace', async t => {
  t.after(() => {delete globalThis.requestAnimationFrame;});
  globalThis.requestAnimationFrame = callback => setImmediate(callback);

  const snapshot = {items:[
    {workspaceId:'A',sessionIds:['a','blank']}, {workspaceId:'B',sessionIds:['b','archived']}
  ],archivedSessionIds:['archived']};
  let current = 'b';
  const menus = new Map(), openedFiles = [], openedTabs = [];
  let afterRequest;
  const side = {
    mounted:{getSnapshot:() => current}, isExpanded:() => true,
    openTabs:{getSnapshot:() => []}, openTab:(kind,options) => openedTabs.push({kind,options})
  };
  const scope = {
    contextMenus:{register:menu => menus.set(menu.target,menu)},
    effect:fn => fn(), locale:{resolveText:text => text.en},
    uiWorkspace:{openSession:id => {current = id;}},
    workspaces:{list:{getSnapshot:() => snapshot}}
  };
  registerSessionMenu({inject:(_services,fn) => fn(scope),sidebarRight:side,sidebarRightTabs:{get:() => true}},
    async (id,operation,args) => {openedFiles.push({id,operation,args});afterRequest?.();});

  const row = id => menus.get('session').resolve({sessionId:id});
  const workspace = id => menus.get('workspace').resolve({workspaceId:id});
  assert.deepEqual(row('archived'),[]);
  assert.deepEqual(row('unknown'),[]);
  assert.deepEqual(workspace('A'),[]);
  const notes = row('a')[0].children.find(action => action.id === 'notes');
  await notes.run();
  assert.equal(current,'a');
  assert.deepEqual(openedFiles,[{id:'a',operation:'openFile',args:{file:'notes.md'}}]);
  assert.equal(openedTabs[0].kind,'alchemy-editor');

  current = 'blank';
  const picker = workspace('A')[0].children.find(action => action.id === 'files');
  current = 'b';
  await picker.run();
  assert.equal(current,'blank');
  assert.deepEqual(openedTabs[1].options.params,{pickFile:true});

  afterRequest = () => {current = 'b';};
  await notes.run();
  assert.equal(openedTabs.length,2);
});
