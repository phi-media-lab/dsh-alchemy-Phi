import {ViewPlugin} from '@codemirror/view';
import {syntaxTree} from '@codemirror/language';
import {highlightTree} from '@lezer/highlight';

const rowHeight=2, maxColumns=120;
const section=/^\s*(?:\/\/|#|\/\*|--|;)?\s*(?:#?region\s+|MARK:\s*-?\s*)(.+?)(?:\s*\*\/)?$/i;

// Use CodeMirror's measured vertical layout for both paint and hit testing, including
// wrapped lines. Proportional sizing keeps short files at the top of the overview.
export function minimap(highlighters) {
  return ViewPlugin.fromClass(class {
    constructor(view) {
      this.view=view;
      this.dom=document.createElement('div');
      this.dom.className='alchemy-minimap';
      this.dom.setAttribute('role','scrollbar');this.dom.ariaLabel='代码缩略图';this.dom.ariaOrientation='vertical';
      this.dom.tabIndex=0;
      this.canvas=document.createElement('canvas');this.canvas.ariaHidden='true';
      this.thumb=document.createElement('span');
      this.sample=document.createElement('span');this.sample.hidden=true;
      this.dom.append(this.canvas,this.thumb,this.sample);
      view.dom.append(this.dom);
      this.colors=new Map();
      this.schedule=()=>{if(!this.frame)this.frame=requestAnimationFrame(()=>{this.frame=0;this.draw();});};
      this.resize=new ResizeObserver(this.schedule);this.resize.observe(this.dom);
      view.scrollDOM.addEventListener('scroll',this.schedule,{passive:true});
      this.dom.onpointerdown=e=>{
        if(e.button!==0 || !this.layout)return;
        e.preventDefault();
        const y=e.clientY-this.dom.getBoundingClientRect().top;
        const {thumbTop,thumbSize,origin,scale,scrollHeight,viewport}=this.layout;
        if(y<thumbTop || y>thumbTop+thumbSize) view.scrollDOM.scrollTop=(origin+y)/scale-viewport/2;
        this.drag={y,scroll:view.scrollDOM.scrollTop,range:scrollHeight-viewport,
          track:Math.min(this.dom.clientHeight,scrollHeight*scale)-thumbSize};
        this.dom.setPointerCapture(e.pointerId);
      };
      this.dom.onpointermove=e=>{
        if(!this.drag || this.drag.track<=0)return;
        view.scrollDOM.scrollTop=this.drag.scroll+(e.clientY-this.dom.getBoundingClientRect().top-this.drag.y)*this.drag.range/this.drag.track;
      };
      this.dom.onlostpointercapture=()=>{this.drag=null;};
      this.dom.onwheel=e=>{if(e.deltaY){e.preventDefault();view.scrollDOM.scrollTop+=e.deltaY*(e.deltaMode===1?view.defaultLineHeight:e.deltaMode===2?view.scrollDOM.clientHeight:1);}};
      this.dom.onkeydown=e=>{
        const sc=view.scrollDOM;
        const delta={ArrowUp:-view.defaultLineHeight,ArrowDown:view.defaultLineHeight,PageUp:-sc.clientHeight,PageDown:sc.clientHeight,Home:-sc.scrollHeight,End:sc.scrollHeight}[e.key];
        if(delta!==undefined){e.preventDefault();sc.scrollTop+=delta;}
      };
      this.schedule();
    }
    update(u) {
      if(u.docChanged || u.geometryChanged || u.viewportChanged || syntaxTree(u.startState)!==syntaxTree(u.state))this.schedule();
    }
    color(classes) {
      if(!this.colors.has(classes)){
        this.sample.className=classes;
        this.colors.set(classes,getComputedStyle(this.sample).color);
      }
      return this.colors.get(classes);
    }
    draw() {
      const {view,dom,canvas}=this,w=dom.clientWidth,h=dom.clientHeight;
      if(!w || !h)return;
      const dpr=Math.max(2,window.devicePixelRatio || 1);
      if(canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)){
        canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
      }
      const ctx=canvas.getContext('2d');if(!ctx)return;
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
      const sc=view.scrollDOM,scrollHeight=sc.scrollHeight,viewport=sc.clientHeight;
      const scale=rowHeight/view.defaultLineHeight;
      const ratio=sc.scrollTop/Math.max(1,scrollHeight-viewport);
      const origin=ratio*Math.max(0,scrollHeight*scale-h);
      const thumbTop=Math.max(0,sc.scrollTop*scale-origin),thumbSize=Math.min(viewport*scale,h);
      this.layout={scale,scrollHeight,viewport,origin,thumbTop,thumbSize};
      this.thumb.style.top=thumbTop+'px';this.thumb.style.height=thumbSize+'px';
      this.thumb.hidden=scrollHeight<=viewport;
      dom.setAttribute('aria-valuemin','0');dom.setAttribute('aria-valuemax',String(Math.max(0,scrollHeight-viewport)));
      dom.setAttribute('aria-valuenow',String(Math.round(sc.scrollTop)));
      const padding=view.documentPadding.top,doc=view.state.doc;
      const first=view.lineBlockAtHeight(Math.max(0,origin/scale-padding));
      const last=view.lineBlockAtHeight(Math.max(0,(origin+h)/scale-padding));
      const spans=[];
      highlightTree(syntaxTree(view.state),highlighters,(from,to,cls)=>spans.push({from,to,cls}),first.from,last.to);
      const style=getComputedStyle(sc),fg=getComputedStyle(view.dom).color;
      const editorTop=view.documentTop,visible=sc.getBoundingClientRect();
      const textBox=view.contentDOM.getBoundingClientRect();
      const left=textBox.left+1,right=textBox.right-1;
      const columns=Math.min(maxColumns,Math.floor(w)),cell=1;
      let index=0;
      const labels=[];
      for(let n=doc.lineAt(first.from).number,end=doc.lineAt(last.to).number;n<=end;n++){
        const line=doc.line(n),block=view.lineBlockAt(line.from);
        const top=(block.top+padding)*scale-origin;
        const rows=Math.max(1,Math.round(block.height/view.defaultLineHeight));
        const label=section.exec(line.text.slice(0,200))?.[1];
        if(label)labels.push({top,label});
        // CM estimates wrap heights outside the DOM viewport. Use the same height
        // map there so navigation stays aligned as those estimates are refined.
        const stride=Math.max(1,Math.ceil(line.length/rows));
        const firstRow=Math.max(0,Math.floor(-top/rowHeight));
        const lastRow=Math.min(rows,Math.ceil((h-top)/rowHeight));
        for(let row=firstRow;row<lastRow;row++){
          let start=line.from+row*stride,end=Math.min(start+stride,line.to);
          const screenY=editorTop+block.top+(row+.5)*view.defaultLineHeight;
          if(rows>1 && screenY>=visible.top && screenY<visible.bottom){
            const a=view.posAtCoords({x:left,y:screenY}),b=view.posAtCoords({x:right,y:screenY});
            if(a!==null && b!==null && line.from<=a && a<b && b<=line.to){start=a;end=b;}
          }
          const limit=Math.min(end,start+columns);
          if(limit<=start)continue;
          const y=top+row*rowHeight;
          ctx.font='2px '+style.fontFamily;ctx.textBaseline='top';
          let x=0,pos=start;
          while(pos<limit){
            while(index<spans.length && spans[index].to<=pos)index++;
            const match=spans[index],colored=match && match.from<=pos;
            const to=Math.min(limit,colored?match.to:(match?.from??limit));
            ctx.fillStyle=colored?this.color(match.cls):fg;
            const text=line.text.slice(pos-line.from,to-line.from).replace(/\t/g,' '.repeat(view.state.tabSize));
            ctx.fillText(text,x,y,text.length*cell);x+=text.length*cell;pos=to;
          }
        }
      }
      ctx.font='bold 9px '+style.fontFamily;ctx.textBaseline='top';
      for(const {top,label} of labels){
        ctx.fillStyle=getComputedStyle(view.dom).backgroundColor;ctx.fillRect(0,top,w,9);
        ctx.fillStyle=fg;ctx.fillText(label,0,top);
      }
    }
    destroy(){
      cancelAnimationFrame(this.frame);this.resize.disconnect();this.view.scrollDOM.removeEventListener('scroll',this.schedule);this.dom.remove();
    }
  });
}
