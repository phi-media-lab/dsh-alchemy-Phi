import {readFile} from 'node:fs/promises';
import {dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyPatch} from 'diff';
import {build} from 'esbuild';
import {grid} from '../workbench/workbench-appearance.js';

// Apply the gutter fix to the pinned browser module while bundling. Installed
// packages are untouched; an incompatible upstream update must fail the build.
const patch=await readFile(new URL('./scrollbar-gutter.patch',import.meta.url),'utf8');
const upstream=fileURLToPath(import.meta.resolve('ghostty-web'));
const contents=applyPatch(await readFile(upstream,'utf8'),patch);
if (contents===false) throw new Error('Ghostty Web changed; review scrollbar-gutter.patch before updating.');
await build({
  entryPoints:['screen.js'],outfile:'client.screen.js',bundle:true,minify:true,
  format:'iife',external:['fs','fs/promises'],
  define:{ALCHEMY_FONT_SIZE:String(grid.fontSize),ALCHEMY_FONT_WEIGHT:String(grid.weight),
    ALCHEMY_CELL_WIDTH:String(grid.cellWidth),ALCHEMY_LINE_HEIGHT:String(grid.lineHeight)},
  plugins:[{
    name:'ghostty-scrollbar-gutter',
    setup(builder) {
      builder.onResolve({filter:/^ghostty-web$/},()=>({path:upstream,namespace:'ghostty-scrollbar-gutter'}));
      builder.onLoad({filter:/.*/,namespace:'ghostty-scrollbar-gutter'},()=>({
        contents,resolveDir:dirname(upstream),loader:'js'
      }));
    }
  }]
});
