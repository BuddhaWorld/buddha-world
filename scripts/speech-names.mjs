// Complete proper names define continuous audio ranges. No display text changes.
// A TTS pronunciation dictionary alone did not remove the observed internal pause.
// Readings follow the saved Fodizi annotated edition; 万行 follows the user's hèng correction.
const names=[
 ['释迦牟尼佛','shi4 jia1 mou2 ni2 fo2'],
 ['文殊师利菩萨','wen2 shu1 shi1 li4 pu2 sa4'],
 ['文殊师利法王子菩萨','wen2 shu1 shi1 li4 fa3 wang2 zi3 pu2 sa4'],
 ['地藏菩萨','di4 zang4 pu2 sa4'],
 ['观世音菩萨','guan1 shi4 yin1 pu2 sa4'],
 ['普贤菩萨','pu3 xian2 pu2 sa4'],
 ['弥勒菩萨','mi2 le4 pu2 sa4'],
 ['虚空藏菩萨','xu1 kong1 zang4 pu2 sa4'],
 ['财首菩萨','cai2 shou3 pu2 sa4'],
 ['定自在王菩萨','ding4 zi4 zai4 wang2 pu2 sa4'],
 ['无尽意菩萨','wu2 jin4 yi4 pu2 sa4'],
 ['解脱菩萨','jie3 tuo1 pu2 sa4'],
 ['普广菩萨','pu3 guang3 pu2 sa4'],
 ['师子奋迅具足万行如来','shi1 zi3 fen4 xun4 ju4 zu2 wan4 heng4 ru2 lai2'],
 ['觉华定自在王如来','jue2 hua2 ding4 zi4 zai4 wang2 ru2 lai2'],
 ['一切智成就如来','yi1 qie4 zhi4 cheng2 jiu4 ru2 lai2'],
 ['清净莲华目如来','qing1 jing4 lian2 hua2 mu4 ru2 lai2'],
 ['无相如来','wu2 xiang4 ru2 lai2'],
 ['无边身如来','wu2 bian1 shen1 ru2 lai2'],
 ['宝性如来','bao3 xing4 ru2 lai2'],
 ['波头摩胜如来','bo1 tou2 mo2 sheng4 ru2 lai2'],
 ['师子吼如来','shi1 zi3 hou3 ru2 lai2'],
 ['拘留孙佛','ju1 liu2 sun1 fo2'],
 ['毗婆尸佛','pi2 po2 shi1 fo2'],
 ['毘婆尸','pi2 po2 shi1'],
 ['宝胜如来','bao3 sheng4 ru2 lai2'],
 ['宝相如来','bao3 xiang4 ru2 lai2'],
 ['袈裟幢如来','jia1 sha1 chuang2 ru2 lai2'],
 ['大通山王如来','da4 tong1 shan1 wang2 ru2 lai2'],
 ['净月佛','jing4 yue4 fo2'],
 ['山王佛','shan1 wang2 fo2'],
 ['智胜佛','zhi4 sheng4 fo2'],
 ['净名王佛','jing4 ming2 wang2 fo2'],
 ['智成就佛','zhi4 cheng2 jiu4 fo2'],
 ['无上佛','wu2 shang4 fo2'],
 ['妙声佛','miao4 sheng1 fo2'],
 ['满月佛','man3 yue4 fo2'],
 ['月面佛','yue4 mian4 fo2'],
 ['阿弥陀佛','a1 mi2 tuo2 fo2'],
];
const expanded=new Map(names);
for(const [name,pinyin] of names){
 if(name.endsWith('菩萨')){
  expanded.set(name+'摩诃萨',pinyin+' mo2 he1 sa4');
  // 解脱 by itself is usually a common noun in this sutra, not the proper name.
  if(name!=='解脱菩萨')expanded.set(name.slice(0,-2),pinyin.split(' ').slice(0,-2).join(' '));
 }
}
expanded.set('释迦牟尼','shi4 jia1 mou2 ni2');
expanded.set('观音菩萨','guan1 yin1 pu2 sa4');
expanded.set('地藏王菩萨','di4 zang4 wang2 pu2 sa4');
expanded.set('文殊','wen2 shu1');
expanded.set('观音','guan1 yin1');
expanded.set('阿逸多','a1 yi4 duo1');
export const sacredNames=[...expanded].map(([name,pinyin])=>({name,syllables:pinyin.split(' ')})).sort((a,b)=>b.name.length-a.name.length);

export function namePronunciations(text,spellings){
 const occupied=new Set(),found=[];
 for(const entry of sacredNames){
  let from=0,index;
  while((index=text.indexOf(entry.name,from))!==-1){
   const positions=Array.from({length:entry.name.length},(_,i)=>index+i);from=index+entry.name.length;
   if(positions.some(i=>occupied.has(i)))continue;
   positions.forEach(i=>occupied.add(i));
   if(!found.some(e=>e.name===entry.name))found.push(entry);
  }
 }
 return found.map(entry=>{
  let spoken=entry.name;
  for(const rule of spellings)spoken=spoken.split(rule.from).join(rule.to);
  return {name:entry.name,spoken,tone:spoken+'/'+entry.syllables.map(s=>'('+s+')').join('')};
 });
}
