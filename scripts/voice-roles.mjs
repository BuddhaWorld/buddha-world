// Performance choices are separate from canonical scripture and visible text.
const system=(voiceId,style,speed=.94,pitch=0,emotion='calm',sound='hall')=>({voiceId:`Chinese (Mandarin)_${voiceId}`,style,speed,pitch,emotion,sound,custom:false});
const buddha={profile:'profile.json',style:'八六版如来参考声线，庄重慈和，轻回声',speed:.92,pitch:0,emotion:'calm',sound:'hall',custom:true};
export const voiceRoles={
 shakyamuni:buddha,
 narrator:{profile:'profiles/narrator.json',style:'八六版唐三藏参考声线，平和清晰叙述',speed:.97,pitch:0,emotion:'calm',sound:'clear',custom:true},
 guanyin:{profile:'profiles/guanyin.json',style:'八六版观音参考声线，慈和庄重',speed:.94,pitch:0,emotion:'calm',sound:'hall',custom:true},
 'lion-buddha':buddha,'flower-buddha':buddha,'buddha-4':buddha,
 ksitigarbha:system('Gentleman','沉稳温润的男声，悲愿与慈悲',.93,-1),
 manjushri:system('Gentle_Youth','清朗平稳的男声',.94),
 samantabhadra:system('Lyrical_Voice','温厚庄重的男声',.94,-1),
 akasagarbha:system('Radio_Host','清晰沉静的男声',.94,-1),
 dingzizai:system('Male_Announcer','端正沉着的男声',.94),
 puguang:system('Gentleman','端正温厚的男声',.95,1),
 brahmin:system('Warm_Bestie','清澈柔和的成年女声，救母哀求处保留悲伤与克制抽泣',.94,0,'sad','clear'),
 guangmu:system('Wise_Women','悲悯坚定的女声',.93,0,'sad','clear'),
 maya:system('Wise_Women','慈和庄重的成熟女声',.94,0,'calm','hall'),
 'guangmu-child':system('Warm_Girl','柔弱稚嫩而悲伤的女声',.94,1,'sad','clear'),
 elder:system('Gentle_Youth','年轻而郑重的男声',.95,0,'calm','clear'),
 daibian:system('Reliable_Executive','温厚沉稳的长者男声',.94,-1),
 arhat:system('Radio_Host','平和清晰的男声',.92,-1),
 wudu:system('Reliable_Executive','低沉端正、从容解释的鬼王男声',.92,-2),
 edu:system('Male_Announcer','低沉有力的鬼王男声',.93,-2),
 zhuming:system('Radio_Host','厚重肃穆的鬼王男声',.93,-2),
 yama:system('Male_Announcer','威严平稳的男声',.92,-3),
 dhritarashtra:system('Reliable_Executive','庄重有力的天王男声',.94,-1),
 jianlao:system('News_Anchor','端庄坚定的地神女声',.94,-1),
};
export function performanceText(entry){
 if(entry.speakerId==='brahmin'&&/愿佛慈[悯愍]|我母死来未久/.test(entry.text))return '(sniffs)'+entry.speechText;
 return entry.speechText;
}
