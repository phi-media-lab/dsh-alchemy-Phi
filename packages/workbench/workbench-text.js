import {grid} from './workbench-appearance.js';

// Full-width ideographs, syllables and punctuation have two terminal cells.
// Keep grapheme clusters (including emoji and combining marks) as native text.
const wideGlyph=/[\u1100-\u115f\u2e80-\u303e\u3041-\u3096\u309b-\u30ff\u3105-\u312f\u3131-\u318e\u31a0-\u31bf\u31f0-\u321e\u3220-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe19\ufe30-\ufe6b\uff01-\uff60\uffe0-\uffe6\u{20000}-\u{3fffd}]\p{M}*/gu;

const wide=new RegExp('(?:'+wideGlyph.source+')+','gu');
let context;
const advances=new Map();

// The DOM may use a different fallback face for Han, Kana and Hangul. Its real advance
// can differ from CSS's 1ic. Give neighboring glyphs with the same advance a single span.
function runs(text,emit) {
  if (!context) {
    context=document.createElement('canvas').getContext('2d');
    context.font=grid.weight+' '+grid.fontSize+'px '+grid.fontFamily;
  }
  let start=0,previous;
  for (const glyph of text.matchAll(wideGlyph)) {
    const value=glyph[0];
    let advance=advances.get(value);
    if (advance===undefined) {
      advance=context.measureText(value).width;
      if (advances.size>=4096) advances.clear();
      advances.set(value,advance);
    }
    if (previous!==undefined && advance!==previous) {
      emit(start,glyph.index,previous);start=glyph.index;
    }
    previous=advance;
  }
  emit(start,text.length,previous);
}

// Use the view package from the owning plugin: CodeMirror extensions are runtime-specific.
export function wideCharacterSpacing({Decoration,MatchDecorator,ViewPlugin}) {
  const marks=new MatchDecorator({regexp:new RegExp(wide),decorate(add,from,_to,match) {
    runs(match[0],(start,end,advance)=>add(from+start,from+end,
      Decoration.mark({class:'alchemy-wide',attributes:{style:'--alchemy-glyph:'+advance+'px'}})));
  }});
  return ViewPlugin.fromClass(class {
    constructor(view) {this.decorations=marks.createDeco(view);}
    update(change) {this.decorations=marks.updateDeco(change,this.decorations);}
  },{decorations:plugin=>plugin.decorations});
}

export function setGridText(node,text) {
  node.classList.add('alchemy-mono');
  const children=document.createDocumentFragment();
  let pos=0;
  for(const match of text.matchAll(wide)) {
    children.append(text.slice(pos,match.index));
    runs(match[0],(start,end,advance)=>{
      const span=document.createElement('span');
      span.className='alchemy-wide';span.style.setProperty('--alchemy-glyph',advance+'px');
      span.textContent=match[0].slice(start,end);children.append(span);
    });
    pos=match.index+match[0].length;
  }
  children.append(text.slice(pos));
  node.replaceChildren(children);
}
