import {spawnSync} from 'node:child_process';
import {mkdirSync,appendFileSync,readFileSync} from 'node:fs';
const args=process.argv.slice(2),chapter=args.find(x=>x.startsWith('--chapter='))?.split('=')[1]??'dizang-01';
if(chapter!=='dizang-01')throw new Error('该经品尚未接入');
const stages={import:['npm','run','content:import'],content:['npm','run','content:validate'],scenes:['npm','run','scene:validate'],test:['npm','test'],build:['npm','run','build'],browser:['npm','run','test:e2e']};
const only=args.find(x=>x.startsWith('--stage='))?.split('=')[1],selected=only?[only]:['import','content','scenes','test','build'];
mkdirSync('work',{recursive:true});const log='work/pipeline.jsonl';
for(const name of selected){if(!stages[name])throw new Error('未知制作阶段');const [command,...params]=stages[name];console.log(`正在执行：${name}`);const start=Date.now(),r=spawnSync(command,params,{stdio:'inherit'});appendFileSync(log,JSON.stringify({chapter,stage:name,startedAt:new Date(start).toISOString(),durationMs:Date.now()-start,status:r.status})+'\n');if(r.status!==0)process.exit(r.status??1);}
console.log('已完成所选制作阶段。');
