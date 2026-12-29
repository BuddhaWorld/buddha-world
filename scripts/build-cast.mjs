import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs';
import {Converter} from 'opencc-js';
const cn=Converter({from:'tw',to:'cn'});
const base='content/sutras/dizang-jing/';
const full=JSON.parse(readFileSync(base+'full-sutra.json','utf8'));
const design=JSON.parse(readFileSync('content/art-reference/cast-design.json','utf8'));
const sources=[
 {id:'sutra',title:'《地藏菩萨本愿经》十三品',url:'https://cbetaonline.dila.edu.tw/zh/T0412',note:'经文身份、名号及相互关系的依据；采用项目已保存底本。'},
 {id:'manjushri',title:'奈良国立博物馆 · 文殊菩萨像',url:'https://emuseum.nich.go.jp/detail?content_base_id=100090&content_part_id=0&content_pict_id=0&langId=zh',note:'骑狮、五髻、智慧剑、莲上经卷。'},
 {id:'shakyamuni',title:'大都会艺术博物馆 · 释迦三尊图',url:'https://www.metmuseum.org/art/collection/search/74813',note:'参考彩绘人物的面容与衣料；本项目站姿、持莲与配色另依用户参考图。'},
 {id:'ksitigarbha',title:'大都会艺术博物馆 · 地藏菩萨绘像',url:'https://www.metmuseum.org/art/collection/search/39883',note:'僧形、剃发、袈裟、锡杖与宝珠。'},
 {id:'samantabhadra',title:'奈良国立博物馆 · 普贤菩萨像',url:'https://www.narahaku.go.jp/collection/1009-0.html',note:'白象、合掌；六牙白象亦见《法华经·普贤菩萨劝发品》。'},
 {id:'guanyin',title:'奈良国立博物馆 · 白衣观音像',url:'https://www.narahaku.go.jp/english/collection/942-0.html',note:'选用白衣观音绘像传统；净瓶与杨柳为本项目采用的常见图像元素。'},
 {id:'akasagarbha',title:'国立博物馆藏 · 虚空藏菩萨像',url:'https://emuseum.nich.go.jp/detail?content_base_id=100097&content_part_id=000&content_pict_id=0&langId=ja&webView=',note:'宝冠、莲上三宝珠、与愿手势；衣色作艺术调整。'},
 {id:'maitreya',title:'奈良国立博物馆 · 弥勒菩萨像',url:'https://www.narahaku.go.jp/collection/1464-0.html',note:'采用宝冠菩萨形与塔冠传统，不采用布袋和尚形。'},
 {id:'lotus',title:'《妙法莲华经》卷七',url:'https://cbetaonline.dila.edu.tw/zh/T0262_007',note:'无尽意供奉璎珞、天龙八部及普贤六牙白象的文本参照。'},
 {id:'caishou',title:'法鼓文理学院佛学辞典 · 财首菩萨',url:'https://glossaries.dila.edu.tw/search?commit=Search&locale=zh-TW&term=%E8%B2%A1%E9%A6%96%E8%8F%A9%E8%96%A9&utf8=%E2%9C%93',note:'名号及其他经论提及；不将财首误作持钱币的民间财神。'},
 {id:'kings',title:'国史馆台湾文献馆 · 四大天王',url:'https://www.th.gov.tw/Epaper_Content/237/8145/',note:'采用常见汉传持物：琵琶、宝剑、龙、宝伞；文中亦说明不同传统有异。'},
 {id:'yama',title:'奈良国立博物馆 · 十王图',url:'https://www.narahaku.go.jp/english/collection/1006-0.html',note:'阎罗采用冠服审官形的绘画传统。'}
];
const entries=[];
function add(id,name,category,atlas,cell,appearance,terms=[],refs=[],identity=''){
 const queries=[name,...terms].map(cn);const passages=[];
 for(const ch of full.chapters)for(const p of ch.paragraphs){const text=cn(p.text);const term=queries.find(q=>text.includes(q));if(!term)continue;const at=text.indexOf(term);passages.push({chapter:ch.number,paragraph:p.id,excerpt:p.text.slice(Math.max(0,at-12),at+term.length+50)});break;}
 entries.push({id,name,category,aliases:terms,chapters:passages.map(p=>p.chapter),passages,appearance,identity,evidence:refs.length?'传统绘像或典籍参照':'艺术设定',note:refs.length?'借鉴所列传统特征，面容、衣色与姿态为本项目重绘。':'本经未规定完整相貌；此形象为依据名号或叙事作用设计的艺术表达，并非有据可考的定相。',references:['sutra',...refs],art:{atlas,cell,columns:4,rows:['principal','support','story'].includes(atlas)?2:3,file:`cast/${atlas}.png`}});
}
add('shakyamuni','释迦牟尼佛','诸佛','principal',0,'黑色螺发、温和低眉、黄袍绿缘、胸前粉莲。',['释迦牟尼'],['shakyamuni'],'本经说法者；站姿与持莲沿用用户提供的参考形象。');
add('manjushri','文殊师利菩萨','菩萨','principal',1,'青狮、智慧剑、莲上经卷，少年般清朗面容。',['文殊'],['manjushri']);
add('ksitigarbha','地藏菩萨','菩萨','principal',2,'剃发僧形、红金袈裟、锡杖、明珠。',['地藏'],['ksitigarbha'],'长者子、婆罗门女、光目女及先度众生而后成佛的国王，均为经中揭示的往昔身份。');
add('guanyin','观世音菩萨','菩萨','principal',3,'白衣覆首，杨柳与净瓶，慈和面容。',['观音'],['guanyin']);
add('samantabhadra','普贤菩萨','菩萨','principal',4,'白象承托，淡紫衣饰，合掌。',['普贤'],['samantabhadra','lotus']);
add('maitreya','弥勒菩萨','菩萨','principal',5,'宝冠顶饰小塔，金绿衣饰，菩萨装束。',['弥勒','阿逸多'],['maitreya']);
add('akasagarbha','虚空藏菩萨','菩萨','principal',6,'蓝紫衣饰，宝冠，莲上三宝珠，垂手与愿。',['虚空藏'],['akasagarbha']);
add('maya','摩耶夫人','经中人物','principal',7,'成熟端雅面容，玫红纱衣、王冠与面纱，合掌。',['佛母'],[],'释迦牟尼佛之母，第三品向地藏菩萨请问。');
const supports=[
 ['caishou','财首菩萨','菩萨','青金长衣、低冠，庄重合掌。',['财首'],['caishou'],'无毒鬼王为其往昔身份。'],
 ['dingzizai','定自在王菩萨','菩萨','紫白衣饰、三叶高冠、禅坐。',['定自在王菩萨'],[],'与觉华定自在王如来是不同名号，不混同。'],
 ['wujinyi','无尽意菩萨','菩萨','青白衣饰，双手奉珠璎珞。',['无尽意'],['lotus'],'光目女故事中的罗汉，为无尽意菩萨往昔身份；奉璎珞取自《法华经》。'],
 ['jietuo','解脱菩萨','菩萨','莲冠、玫瑰与乳白衣饰、举手安慰。',['解脱菩萨'],[],'光目女母亲为其往昔身份；本经不规定菩萨性别或完整容貌。'],
 ['puguang','普广菩萨','菩萨','扇形宝冠、橙红长衣，双手展开。',['普广'],[],'第六品请问利益众生之事。'],
 ['jianlao','坚牢地神','护法诸神','褐绿衣裙，花冠，捧谷穗与器皿。',['坚牢'],[],'第十一品主讲护法；此女性造型和持物是艺术设定。'],
 ['shakra','帝释','护法诸神','蓝白王服、金冠、小金刚杵。',['帝释'],[],'经中与梵王并称；本项目选用天帝冠服形。'],
 ['brahma','梵王','护法诸神','红白王服，数面展开，手持莲花。',['梵王','大梵天王'],[],'四面造型取传统梵天意象，本经未规定此相貌。']
];
supports.forEach((a,i)=>add(a[0],a[1],a[2],'support',i,...a.slice(3)));
const stories=[
 ['brahmin','婆罗门女','素白紫缘纱衣，年轻女子，虔诚合掌。',['婆罗门女'],'地藏菩萨往昔身份；寻母故事在第一品。'],
 ['elder','长者子','年轻男子，乳白绿色衣饰，举手请问。',['长者子'],'地藏菩萨往昔身份；本经称长者之子，故不画成白须老人。'],
 ['guangmu','光目女','朱红蓝衣、长辫，手捧供食。',['光目'],'地藏菩萨往昔身份；故事见第四品。'],
 ['daibian','大辩长者','白须老人，沙褐长衣，平和请问。',['大辩'],'第七品向地藏菩萨请问亡者所得利益。'],
 ['yuedili','悦帝利','成熟妇人，暗绿与酒红纱衣。',['悦帝利'],'婆罗门女之母。'],
 ['shilashanxian','尸罗善现','灰黑须发，乳白赭黄长衣。',['尸罗善现'],'婆罗门女之父。'],
 ['arhat','光目故事中的罗汉','年长剃发僧人，褐黄袈裟，禅坐。',['有一罗汉'],'经文后揭示为无尽意菩萨往昔身份。'],
 ['vow-king','发愿国王','有须国王，酒红金纹王服，举手发愿。',['一王发愿'],'第四品两王故事中，先度罪苦众生而后成佛者为地藏往昔。']
];stories.forEach((a,i)=>add(a[0],a[1],'经中人物','story',i,a[2],a[3],[],a[4]));
const ba=['绛红金袈裟，宽和面容，举掌说法','象牙白与玫瑰金衣，持莲，柔和面容','琥珀绿缘衣，禅坐，双手说法','粉白长衣，莲目，禅坐','白金衣饰，成熟面容，双手舒展','高挑身姿，蓝缘黄袍，举掌安慰','酒红金衣，圆润面容，掌中宝光','珊瑚色莲纹袈裟，持粉莲','赭红衣饰，方正面容，端坐说法','土红赭袍，持钵，立姿','灰黑螺发，黄褐衣饰，禅坐','绿缘金袍，宽厚面容，举掌','紫金衣饰，椭圆面容，触地手势','绛红田相袈裟，双手持衣','蓝金衣饰，宽肩，端坐说法','月白银蓝衣，合掌站立','赭绿衣饰，方正面容，垂手','青玉缘乳白衣，清瘦面容，说法手势','紫金衣饰，圆润面容，双掌向上','赤褐青玉衣，年长面容，举手说法','金红衣饰，端坐触地','浅桃青缘衣，平和面容，举掌','珍珠白黄袍，圆满面容，禅坐','淡蓝银白衣，修长面容，垂手与愿'];
design.buddhaNames.forEach((name,i)=>add(i===0?'lion-buddha':i===1?'flower-buddha':`buddha-${i+1}`,name,'诸佛',`buddhas-${1+Math.floor(i/12)}`,i%12,ba[i]+'。',name==='毗婆尸佛'?['毗婆尸','毘婆尸']:[],[],i===4?'主命鬼王未来受记之佛号；不是当前法会中的另一位说话者。':i===19?'与第四品的一切智成就如来分别登记，不因名号近似而合并。':'经中具名，未给出区别于其他佛的完整面容与衣饰；以不同面容、袈裟与手势作艺术区分。'));
const ga=['玉青甲衣、合掌迎接、温和成熟面容','长眉铜红面容，眼纹冠饰','深红面容、蓝衣、空钵','灰蓝面容、紫衣、光珠','棕金面容、绿衣、贝形盾','紫色衣饰、铃杖','青绿甲衣、蛇杖、封口壶','柔和面容、粉绿衣饰、合掌','白金衣饰、花盘、微笑','朱白礼服、低首合掌','绿面短角、黑金甲、护持手势','蓝灰面容、绛红甲、抱臂','宽口面容、红银甲','白虎首、蓝金衣甲','暗红虎首、白金甲','赤虎首、青绿衣甲','紫黑衣袍、铃饰','飞翼、蓝飘带、银甲','紫金甲、闪电形持物','狼牙面容、锈金甲','衣冠遍饰眼纹','兽面肩饰、赭袍','深色面容、负石、绿巾','清瘦面容、褐色衣饰、空钵','风云冠、红褐面容、灰金披风','橙袍、谷粮碗','蓝绿衣、宝匣、钥匙','绿袍、牛相随','羽披、白鸟停掌','棕金甲、鹿相随','银面具、紫色长衣','成熟女性、红白衣饰、护持花盖','白发髻、青白礼服、生命光珠','青紫衣饰、药草、药钵','山杖、铜甲、沉稳面容','三眼、赤甲','四眼、青银衣','五眼、紫金衣','螺冠、珊瑚灰衣、礼板','高螺冠、蓝金衣、长杖','象牙冠、青红甲、月形盾','高象牙冠、红青礼服、长枪','蓝环巾、橙绿衣、花饰','紫环巾、红金礼服、长幡','官帽、酒红朝服、笏板','多臂护持、青绿面容','鹿角、青金龙纹王服、宝珠','金色鹰首、展翼、红绿衣饰'];
design.ghostNames.forEach((name,i)=>add(i===0?'wudu':i===10?'edu':i===32?'zhuming':i===44?'yama':i===45?'yaksha':i===46?'nagaraja':i===47?'garuda':`ghost-${i}`,name,i<44?'鬼王':i===44?'护法诸神':'天龙八部',`ghosts-${1+Math.floor(i/12)}`,i%12,ga[i]+'。',i===0?['无毒']:i===44?['阎罗']:i>=45?['八部']:[],i===44?['yama']:[],i===0?'第一品迎接婆罗门女；佛陀揭示其为财首菩萨往昔身份。':i===32?'第八品护持生死中的众生，未来受记为无相如来。':i>=38&&i<44?'仅按经文名号设计独立形象，不擅自等同于其他神话角色。':i>=45?'本图为群体的代表形象，并非经中具名个体。':''));
const aa=['蓝金甲、琵琶','红金甲、宝剑','青金甲、臂上盘龙','蓝白金甲、宝伞','蓝白衣、浪冠、海螺','玉绿衣、江纹长带、芦杖','蓝白衣、净水器','叶冠、绿衣、枝杖','山形冠、赭灰衣','褐白衣、土器','青绿衣、莲苇','绿金衣、谷穗','金红衣、日轮饰','蓝银衣、月饰','紫白长带、云冠','蓝金礼服、合掌','金绿衣、供果','绿袍、花枝与叶冠','白粉天衣、珠冠','玫红青衣、弦乐器','三面多臂、红绿天衣','人身羽翼、笛','人首蛇形、青蓝衣','灰褐身、瘦颈大腹、破衣'];
design.groupNames.forEach((name,i)=>add(i<4?['dhritarashtra','virudhaka','virupaksha','vaisravana'][i]:`assembly-${i}`,name,i<4||i>=4&&i<18?'护法诸神':i===23?'六道众生':'天龙八部',`assembly-${1+Math.floor(i/12)}`,i%12,aa[i]+'。',i<4?['四天王']:i>=19&&i<23?['八部']:i===23?['饿鬼']:[],i<4?['kings']:i>=19&&i<23?['lotus']:[],i<4?'本经以四天王合称；采用常见汉传持物。':i<19?'本经列举的众生类别；本图为代表形象，不给整个群体指定唯一相貌。':i===23?'六道中的饿鬼代表，以克制的画法表现。':'天龙八部的类别形象；八部名称参照《法华经》，本经以八部等总称提及。'));
const caishou=entries.find(e=>e.id==='caishou');caishou.evidence='艺术设定';caishou.note='财首的名号与往昔关系有典籍记载；本图面容、冠饰、衣色及合掌姿态为项目艺术设定，并无据可考的唯一固定像。';
const heavens=['四天王天','忉利天','须焰摩天','兜率陀天','化乐天','他化自在天','梵众天','梵辅天','大梵天','少光天','无量光天','光音天','少净天','无量净天','遍净天','福生天','福爱天','广果天','无想天','无烦天','无热天','善见天','善现天','色究竟天','摩醯首罗天','非想非非想处天'];
for(const dir of readdirSync(base+'chapters')){const file=base+'chapters/'+dir+'/cast-additions.json';if(existsSync(file))for(const addition of JSON.parse(readFileSync(file,'utf8'))){if(entries.some(e=>e.id===addition.id))throw new Error('补充人物标识重复：'+addition.id);entries.push(addition);}}
const result={version:1,sourceHash:full.sha256,sources,chapters:full.chapters.map(c=>({number:c.number,title:cn(c.title)})),heavens,entries};
writeFileSync(base+'cast.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({entries:entries.length,groups:Object.fromEntries([...new Set(entries.map(e=>e.category))].map(k=>[k,entries.filter(e=>e.category===k).length])),withoutPassage:entries.filter(e=>!e.chapters.length).map(e=>e.name)}));
