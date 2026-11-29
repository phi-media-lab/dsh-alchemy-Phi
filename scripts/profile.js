import {spawnSync} from 'node:child_process';
import {homedir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../',import.meta.url));
const cli = fileURLToPath(import.meta.resolve('@deepseek-ai/dsh/lib/bin.js'));
const env = {...process.env, DSH_HOME:path.resolve(process.env.ALCHEMY_HOME || path.join(homedir(),'.dsh-alchemy'))};
const [action,...args] = process.argv.slice(2);
const packages = ['workbench','editor','ghostty'];

function run(argv) {
  const child=spawnSync(process.execPath,[cli,...argv],{env,stdio:'inherit'});
  if (child.error) throw child.error;
  if (child.status!==0) process.exit(child.status ?? 1);
}

if (action==='setup') {
  const plugins=packages.map(name=>'@dsh-alchemy/'+name+'@link:'+path.join(root,'packages',name));
  run(['plugin','--profile','web','add',...plugins]);
} else if (action==='web') {
  run(['web',...args]);
} else {
  throw new Error('Use npm run setup or npm run web.');
}
