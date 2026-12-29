import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Converter} from 'opencc-js';
import {speechInput,speechCachePayload,amitabhaPronunciation,pronunciationRules} from '../scripts/speech-pronunciation.mjs';
import {sacredNames,namePronunciations} from '../scripts/speech-names.mjs';

test('普通经句保持既有缓存标识，生僻字只改配音输入',()=>{
 const text='善哉！善哉！吾助汝喜。';
 assert.equal(JSON.stringify(speechCachePayload('voice',{text,...speechInput(text)})),JSON.stringify({voiceFingerprint:'voice',text}));
 const original='忉利天宫，具足万行如来。行住坐卧。';
 const entry={text:original,...speechInput(original)};
 assert.equal(entry.text,original);assert.equal(entry.speechText,'刀利天宫，具足万横如来。行住坐卧。');
 assert.ok(entry.pronunciationTones.includes('万横/(wan4)(heng4)'));
 assert.notDeepEqual(speechCachePayload('voice',entry),{voiceFingerprint:'voice',text:original});
});
test('没有准确常用同音字时保留文字并指定声调',()=>{
 const result=speechInput('阿耨多罗三藐三菩提，一渧。');
 assert.equal(result.speechText,'阿耨多罗三渺三菩提，一滴。');
 assert.ok(result.pronunciationTones.includes('耨/(nou4)'));
});
test('乐按注音图分词处理，不把安乐、妙乐和快乐改成药',()=>{
 const text='知苦乐法。愿乐欲闻。作诸伎乐，歌乐弦管，能令子母，不得安乐。受胜妙乐，受大快乐。';
 const result=speechInput(text);
 assert.equal(result.speechText,'知苦药法。愿药欲闻。作诸技月，歌月弦管，能令子母，不得安乐。受胜妙乐，受大快乐。');
 for(const tone of ['知苦药法/(zhi1)(ku3)(yao4)(fa3)','愿药欲闻/(yuan4)(yao4)(yu4)(wen2)','技月/(ji4)(yue4)','歌月/(ge1)(yue4)'])assert.ok(result.pronunciationTones.includes(tone));
 const unchanged='化乐天，常得安乐，受胜妙乐，受大快乐。';
 assert.deepEqual(speechCachePayload('voice',{text:unchanged,...speechInput(unchanged)}),{voiceFingerprint:'voice',text:unchanged});
});
test('向者只在配音输入中固定为 xiang4 zhe3',()=>{
 const text='向者，又蒙世尊普告大众，欲称扬地藏利益等事。';
 const entry={text,...speechInput(text)};
 assert.equal(entry.text,text);
 assert.equal(entry.speechText,'像者，又蒙世尊普告大众，欲称扬地藏利益等事。');
 assert.ok(entry.pronunciationTones.includes('像者/(xiang4)(zhe3)'));
});
test('汝知数不句末读否，其他否定词不变',()=>{
 const text='不可思议，如是来会，汝知数不？';
 const entry={text,...speechInput(text)};
 assert.equal(entry.text,text);
 assert.equal(entry.speechText,'不可思议，如是来会，汝知数否？');
 assert.ok(entry.pronunciationTones.includes('汝知数否/(ru3)(zhi1)(shu4)(fou3)'));
});
test('圣女和大辩长者句末疑问不读 fǒu，普通否定和解脱不易不变',()=>{
 const questions=['『我闻铁围之内，地狱在中，是事实不？』','是命终人，得大利益及解脱不？」'];
 for(const text of questions){const entry={text,...speechInput(text)};assert.equal(entry.text,text);assert(entry.speechText.includes('否？'));assert(entry.pronunciationTones?.some((t:string)=>t.endsWith('(fou3)')));}
 const ordinary='圣女又问大鬼王曰：不知、不能、不信、不敬；解脱不易。';
 assert.deepEqual(speechCachePayload('voice',{text:ordinary,...speechInput(ordinary)}),{voiceFingerprint:'voice',text:ordinary});
});
test('佛菩萨完整名号按最长名字定位，同音替换仍覆盖完整名字',()=>{
 const text='布施觉华定自在王如来塔寺。师子奋迅具足万行如来。文殊师利法王子菩萨摩诃萨。释迦牟尼佛。';
 const entry={text,...speechInput(text)};
 assert.equal(entry.text,text);
 assert.deepEqual(namePronunciations(text,pronunciationRules).map((n:any)=>n.tone),[
  '文殊师利法王子菩萨摩喝萨/(wen2)(shu1)(shi1)(li4)(fa3)(wang2)(zi3)(pu2)(sa4)(mo2)(he1)(sa4)',
  '师子奋迅具足万横如来/(shi1)(zi3)(fen4)(xun4)(ju4)(zu2)(wan4)(heng4)(ru2)(lai2)',
  '觉华定自在王如来/(jue2)(hua2)(ding4)(zi4)(zai4)(wang2)(ru2)(lai2)',
  '释加牟尼佛/(shi4)(jia1)(mou2)(ni2)(fo2)',
 ]);
 assert(!speechInput('悉使解脱，永离诸苦。').pronunciationTones);
 assert.equal(namePronunciations('即解脱菩萨是。',pronunciationRules)[0].name,'解脱菩萨');
});
test('名号音节完整，经文没有把佛菩萨名号分到相邻两屏',()=>{
 assert.equal(new Set(sacredNames.map((n:any)=>n.name)).size,sacredNames.length);
 for(const entry of sacredNames){assert.equal([...entry.name].length,entry.syllables.length,entry.name);assert(entry.syllables.every((s:string)=>/^[a-z]+[1-5]$/.test(s)));}
 const convert=Converter({from:'tw',to:'cn'}),root='content/sutras/dizang-jing/chapters';
 for(const dir of fs.readdirSync(root)){
  const file=`${root}/${dir}/scripture.json`;if(!fs.existsSync(file))continue;
  const segments=JSON.parse(fs.readFileSync(file,'utf8')).segments;
  for(let i=1;i<segments.length;i++){
   const left=convert(segments[i-1].text),text=left+convert(segments[i].text);
   for(const name of sacredNames){let start=0,index;while((index=text.indexOf(name.name,start))!==-1){assert(!(index<left.length&&index+name.name.length>left.length),`${name.name} 被 ${segments[i].id} 拆开`);start=index+name.name.length;}}
  }
 }
});
test('阿弥陀佛固定读 ā，显示文字和其他含阿词语保持不变',()=>{
 const text='阿弥陀佛。阿耨多罗三藐三菩提。阿弥陀佛。';
 const entry={text,...speechInput(text,[amitabhaPronunciation])};
 assert.equal(entry.text,text);
 assert.equal(entry.speechText,'啊弥陀佛。阿耨多罗三藐三菩提。啊弥陀佛。');
 assert.deepEqual(entry.pronunciationTones,['啊弥陀佛/(a1)(mi2)(tuo2)(fo2)']);
 assert.deepEqual(speechInput('阿弥陀佛，请安心入座。'),speechInput('阿弥陀佛，请安心入座。',[amitabhaPronunciation]));
 const reviewedMantra='唵，修多利，修摩利，娑婆喝。';
 assert.deepEqual(speechCachePayload('voice',{text:reviewedMantra,...speechInput(reviewedMantra,[amitabhaPronunciation])}),{voiceFingerprint:'voice',text:reviewedMantra});
});
