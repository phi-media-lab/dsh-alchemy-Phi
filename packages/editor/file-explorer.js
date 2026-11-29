const iconTypes={
  py:'python',js:'javascript',mjs:'javascript',cjs:'javascript',ts:'typescript',tsx:'react_ts',jsx:'react',
  cu:'cuda',cuh:'cuda',c:'c',cpp:'cpp',cc:'cpp',h:'h',hpp:'hpp',
  sh:'console',bash:'console',zsh:'console',json:'json',toml:'toml',yaml:'yaml',yml:'yaml',
  md:'markdown',txt:'document',png:'image',jpg:'image',jpeg:'image',webp:'image',gif:'image'
};
const sortNames=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const nameOf=file=>file.split('/').at(-1);
function element(tag,cls) {
  const el=document.createElement(tag);
  if (cls) el.className=cls;
  return el;
}
function icon(type) {
  const el=element('span','alchemy-file-icon');
  el.dataset.icon=type;el.ariaHidden='true';return el;
}
function fileIcon(file) {return icon(iconTypes[file.split('.').at(-1).toLowerCase()] || 'file');}

function makeTree(files) {
  const root={children:new Map()};
  for (const file of files) {
    const parts=file.label.split('/');
    let parent=root;
    for (let i=0;i<parts.length-1;i++) {
      const name=parts[i];
      if (!parent.children.has(name)) parent.children.set(name,{name,path:parts.slice(0,i+1).join('/'),children:new Map()});
      parent=parent.children.get(name);
    }
    parent.children.set(parts.at(-1),{name:parts.at(-1),...file});
  }
  return root;
}

export function fileExplorer(root,sessionId,{open,openImage,saveFile,newFile}) {
  const nav=element('nav','alchemy-explorer'),main=element('div','alchemy-editor-main');
  nav.ariaLabel='文件资源管理器';
  const toggle=element('button','alchemy-tree-toggle'),caption=element('span');
  caption.textContent='资源管理器';
  const glyph=element('span','alchemy-sidebar-glyph');glyph.ariaHidden='true';
  toggle.append(caption,glyph);
  const tree=element('div','alchemy-file-tree');
  tree.setAttribute('role','tree');tree.ariaLabel='实验文件';
  const sash=element('div','alchemy-tree-sash');sash.role='separator';sash.ariaOrientation='vertical';sash.ariaLabel='调整文件树宽度';sash.tabIndex=0;
  const add=element('button','alchemy-new-file');
  add.textContent='+';
  add.title='New file / 新建文件';
  add.setAttribute('aria-label',add.title);
  add.onclick=()=>newFile();
  const header=element('div','alchemy-explorer-header');
  header.append(toggle,add);
  nav.append(header,tree,sash);
  const title=element('button','alchemy-editor-title');
  const titleName=element('span','alchemy-title-name'),location=element('span','alchemy-title-location');
  title.append(titleName,location);title.ariaHasPopup='dialog';title.disabled=true;
  const bar=element('div','alchemy-editor-titlebar'),saveButton=element('button','alchemy-save-file');
  const status=element('span','alchemy-save-announcement');
  status.setAttribute('role','status');
  const shortcut=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘S':'Ctrl+S';
  const saveStates={
    loading:['保存','正在载入文件'],ready:['保存','保存当前文件'],dirty:['保存','有未保存的更改'],
    saving:['保存中','正在写入文件'],saved:['已保存','更改已保存'],
    error:['重试保存','保存失败，可以重试'],conflict:['版本冲突','请选择要保留的版本']
  };
  function setSaveState(state) {
    if(saveButton.dataset.state===state)return;
    const [label,description]=saveStates[state];
    saveButton.dataset.state=state;saveButton.textContent=label;
    saveButton.title=description+'（'+shortcut+'）';saveButton.ariaLabel='保存当前文件';
    saveButton.disabled=state==='loading' || state==='conflict';
    status.textContent=description;
  }
  saveButton.type='button';saveButton.setAttribute('aria-keyshortcuts','Meta+S Control+S');
  saveButton.onclick=saveFile;setSaveState('loading');
  bar.append(title,saveButton,status);
  const body=element('div','alchemy-editor-body');main.append(bar,body);root.append(nav,main);

  const storageKey='alchemy:explorer:'+sessionId;
  let prefs={};
  try {prefs=JSON.parse(sessionStorage.getItem(storageKey)) || {};} catch {}
  const pinned=new Set(Array.isArray(prefs.pinned)?prefs.pinned:[]);
  const expanded=new Set(), rows=new Map();
  let files=[],byPath=new Map(),model=makeTree([]),signature,active,focused,picker,refreshPicker,titleClick;
  function save() {
    try {sessionStorage.setItem(storageKey,JSON.stringify({...prefs,pinned:[...pinned]}));} catch {}
  }
  function collapse(value) {
    prefs.collapsed=value;root.classList.toggle('alchemy-tree-collapsed',value);
    toggle.ariaExpanded=String(!value);toggle.title=toggle.ariaLabel=value?'展开文件资源管理器':'折叠文件资源管理器';
    tree.hidden=sash.hidden=add.hidden=value;
  }
  function resize(width) {
    prefs.width=Math.max(82,Math.min(380,Math.round(width)));
    root.style.setProperty('--alchemy-tree-width',prefs.width+'px');
  }
  if (Number.isFinite(prefs.width)) resize(prefs.width);
  collapse(!!prefs.collapsed);
  toggle.onclick=()=>{collapse(!prefs.collapsed);save();};
  sash.onpointerdown=e=>{if(e.button===0){sash.setPointerCapture(e.pointerId);e.preventDefault();}};
  sash.onpointermove=e=>{if(sash.hasPointerCapture(e.pointerId))resize(e.clientX-root.getBoundingClientRect().left);};
  sash.onlostpointercapture=save;
  sash.onkeydown=e=>{
    if (!['ArrowLeft','ArrowRight'].includes(e.key)) return;
    e.preventDefault();resize(nav.clientWidth+(e.key==='ArrowLeft'?-10:10));save();
  };
  function markSelection() {
    if (!rows.has(focused)) focused=rows.has(active)?active:rows.keys().next().value;
    for (const [key,row] of rows) {
      row.tabIndex=key===focused?0:-1;
      if (row.dataset.file) row.ariaSelected=String(key===active);
    }
  }
  function ancestors() {
    const parts=byPath.get(active)?.label.split('/').slice(0,-1) || [];
    let changed=false;
    for (let i=1;i<=parts.length;i++) {
      const path=parts.slice(0,i).join('/');
      if (!expanded.has(path)) {expanded.add(path);changed=true;}
    }
    return changed;
  }
  function render() {
    const hadFocus=tree.contains(document.activeElement),fragment=document.createDocumentFragment();
    rows.clear();
    function visit(parent,depth,parentRow) {
      const children=[...parent.children.values()].sort((a,b)=>Number(!!b.children)-Number(!!a.children)||sortNames.compare(a.name,b.name));
      for (let node of children) {
        let name=node.name;
        while (node.children?.size===1) {
          const only=node.children.values().next().value;
          if (!only.children) break;
          node=only;name+='/'+node.name;
        }
        const isFolder=!!node.children,key=isFolder?'dir:'+node.path:node.file;
        const row=element('button','alchemy-tree-row');
        rows.set(key,row);
        row.role='treeitem';row.setAttribute('aria-level',depth+1);
        row.style.setProperty('--depth',String(depth));row.title=node.path || node.label;
        const arrow=element('span','alchemy-disclosure');
        if (isFolder) {
          row.ariaExpanded=String(expanded.has(node.path));
          row.append(arrow,icon(expanded.has(node.path)?'folder-open':'folder'));
          row.onclick=()=>{focused=key;expanded.has(node.path)?expanded.delete(node.path):expanded.add(node.path);render();};
        } else {
          row.dataset.file=node.file;row.append(arrow,fileIcon(node.file));
          row.onclick=e=>{if (node.image) {if(e.detail<2)openImage(node.file);} else open(node.file,e.detail>=2);};
        }
        const label=element('span','alchemy-tree-name');label.textContent=name;row.append(label);
        row.onfocus=()=>{focused=key;markSelection();};
        row.onkeydown=e=>{
          const visible=[...rows.values()],i=visible.indexOf(row);
          if (e.key==='Enter' && !isFolder && !node.image) {e.preventDefault();open(node.file,true);return;}
          let next;
          if(e.key==='ArrowDown') next=visible[i+1];
          else if(e.key==='ArrowUp') next=visible[i-1];
          else if(e.key==='Home') next=visible[0];
          else if(e.key==='End') next=visible.at(-1);
          else if(e.key==='ArrowRight' && isFolder) {if(row.ariaExpanded==='false')row.click();else next=visible[i+1];}
          else if(e.key==='ArrowLeft') {if(row.ariaExpanded==='true')row.click();else next=parentRow;}
          else return;
          e.preventDefault();next?.focus();
        };
        fragment.append(row);
        if (isFolder && expanded.has(node.path)) visit(node,depth+1,row);
      }
    }
    visit(model,0,null);tree.replaceChildren(fragment);markSelection();
    if(hadFocus) rows.get(focused)?.focus({preventScroll:true});
  }
  function updateTitle() {
    if (!active) return;
    title.disabled=false;
    const name=nameOf(active),label=byPath.get(active)?.label || name;
    titleName.textContent=name;location.textContent=label.slice(0,-name.length).replace(/\/$/,'');
    title.querySelector('.alchemy-file-icon')?.remove();title.prepend(fileIcon(active));
    title.dataset.preview=String(!pinned.has(active));
    title.title=label+' · 切换文件';title.ariaLabel='切换文件 · '+label;
  }
  function pin(file) {
    if (!pinned.has(file)) {pinned.add(file);save();if(file===active)updateTitle();}
  }
  function closePicker(focus=true) {
    if (!picker) return;
    picker.remove();picker=null;refreshPicker=null;
    if(focus)title.focus();
  }
  function showPicker() {
    if (picker) {closePicker();return;}
    picker=element('div','alchemy-file-picker');picker.role='dialog';picker.ariaLabel='切换文件';
    const input=element('input'),list=element('div','alchemy-picker-list');
    input.placeholder='按名称查找文件';input.ariaLabel=input.placeholder;
    picker.append(input,list);root.append(picker);
    function matches() {
      const query=input.value.trim().toLowerCase();
      const result=files.filter(f=>!f.image && f.label.toLowerCase().includes(query))
        .sort((a,b)=>Number(pinned.has(b.file))-Number(pinned.has(a.file)) || sortNames.compare(a.label,b.label));
      list.replaceChildren();
      for(const f of result) {
        const button=element('button');button.title=f.label;button.append(fileIcon(f.file),f.label);
        if(pinned.has(f.file))button.ariaLabel=f.label+'（已固定）';
        button.onclick=()=>{closePicker(false);open(f.file,true);};
        list.append(button);
      }
    }
    refreshPicker=matches;input.oninput=matches;matches();input.focus();
    picker.onkeydown=e=>{
      if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closePicker();return;}
      const items=[input,...list.children],i=items.indexOf(document.activeElement);
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus();}
      if(e.key==='Enter' && document.activeElement===input){e.preventDefault();list.firstElementChild?.click();}
    };
    picker.onfocusout=e=>{if(e.relatedTarget && !picker?.contains(e.relatedTarget))closePicker(false);};
  }
  function outside(e) {if(picker && !picker.contains(e.target) && !title.contains(e.target))closePicker(false);}
  document.addEventListener('pointerdown',outside,true);
  title.onclick=e=>{
    clearTimeout(titleClick);
    if(e.detail===0)showPicker();
    else if(e.detail===1)titleClick=setTimeout(showPicker,250);
    else if(e.detail===2 && active)pin(active);
  };
  return {body,pin,setSaveState,
    pickFile() {if (picker) picker.querySelector('input').focus();else showPicker();},
    isPinned:file=>pinned.has(file),
    select(file) {
      if (active===file) return;
      active=file;focused=file;
      if (ancestors()) render();else markSelection();
      rows.get(file)?.scrollIntoView({block:'nearest'});updateTitle();
    },
    update(data) {
      const next=JSON.stringify([data.code,data.images]);
      if (next===signature)return;
      signature=next;
      files=[...data.code,...data.images.map(f=>({...f,image:true}))];
      byPath=new Map(files.map(f=>[f.file,f]));model=makeTree(files);ancestors();render();updateTitle();refreshPicker?.();
    },
    destroy(){clearTimeout(titleClick);document.removeEventListener('pointerdown',outside,true);closePicker(false);nav.remove();main.remove();}
  };
}
