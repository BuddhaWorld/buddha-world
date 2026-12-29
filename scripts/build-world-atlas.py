from pathlib import Path
import json, re, hashlib, sys, xml.etree.ElementTree as ET

ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'content/world-atlas/source'
OUT=ROOT/'content/world-atlas'
NS={'t':'http://www.tei-c.org/ns/1.0'}
TITLES={'T01n0001':'长阿含经','T01n0024':'起世经','T02n0099':'杂阿含经','T08n0235':'金刚般若波罗蜜经','T09n0262':'妙法莲华经','T10n0279':'大方广佛华严经','T11n0310':'大宝积经','T11n0313':'阿閦佛国经','T12n0360':'佛说无量寿经','T12n0365':'佛说观无量寿佛经','T12n0366':'佛说阿弥陀经','T12n0374':'大般涅槃经','T13n0412':'地藏菩萨本愿经','T14n0450':'药师琉璃光如来本愿功德经','T14n0452':'佛说观弥勒菩萨上生兜率天经','T14n0454':'佛说弥勒下生成佛经','T14n0475':'维摩诘所说经','T16n0670':'楞伽阿跋多罗宝经','T19n0945':'大佛顶首楞严经','T29n1558':'阿毗达磨俱舍论'}
def clean(e):
    tag=e.tag.split('}')[-1]
    if tag in ('note','rdg','mulu','foreign'):return ''
    if tag=='tt':return ''.join(clean(c) for c in e if c.get('{http://www.w3.org/XML/1998/namespace}lang','').startswith('zh'))
    if tag=='app':
        child=e.find('t:lem',NS);return clean(child) if child is not None else ''
    if tag=='choice':
        child=e.find('t:corr',NS);return clean(child) if child is not None else ''.join(e.itertext())
    return (e.text or '')+''.join(clean(c)+(c.tail or '') for c in e)
docs={};sources=[]
for key,title in TITLES.items():
    p=BASE/(key+'.xml'); root=ET.fromstring(p.read_bytes());body=root.find('.//t:body',NS);juan='1'; rows=[]
    for e in body.iter():
        tag=e.tag.split('}')[-1]
        if tag=='milestone' and e.get('unit')=='juan':juan=e.get('n','1')
        if tag in ('p','lg'):
            s=''.join(clean(e).split())
            if s:rows.append({'id':e.get('{http://www.w3.org/XML/1998/namespace}id',''),'juan':juan,'text':s})
    docs[key]=rows
    sources.append({'id':key,'title':title,'type':'论书' if key=='T29n1558' else '经藏','url':f'https://cbetaonline.dila.edu.tw/zh/T{key.split("n")[1]}','snapshot':'2026-12-07','sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'sourceUrl':f'https://github.com/cbeta-git/xml-p5a/blob/master/T/{key[:3]}/{key}.xml','paragraphCount':len(rows)})

evidence={}
def ref(key,term,juan=None):
    matches=[p for p in docs[key] if term in p['text'] and (juan is None or str(juan)==p['juan'])]
    assert matches,(key,term,juan)
    p=matches[0];i=p['text'].index(term);start=max(0,i-48);end=min(len(p['text']),i+230)
    quote=p['text'][start:end]
    rid=f'{key}:{p["id"]}:{i}'
    evidence[rid]={'id':rid,'sourceId':key,'paragraphId':p['id'],'juan':p['juan'],'anchor':term,'excerpt':quote,'excerptStart':start,'url':f'https://cbetaonline.dila.edu.tw/zh/T{key.split("n")[1]}_{int(p["juan"]):03d}'}
    return rid
def R(key,term,juan=None):return ref(key,term,juan)
scenes=[]
def add(id,name,group,model,description,refs,assemblies=None,parent=None,notes=None,features=None,aliases=None):
    scenes.append(dict(id=id,name=name,group=group,model=model,description=description,references=refs,assemblies=assemblies or [],parent=parent,notes=notes or '模型的建筑形制、色彩与尺度为艺术表达；地图用于关系导航，不表示现实距离。',features=features or [],aliases=aliases or [],seed=sum((i+1)*ord(c) for i,c in enumerate(id))))
def assembly(title,context,route=None):return {'title':title,'context':context,'route':route,'status':'可进入法会' if route else '场景与出处'}
dz=assembly('地藏菩萨本愿经','忉利天宫 · 为母说法','?法会=地藏经&品=1&句=1')
E='人间道场';C='须弥山海';H='欲界诸天';F='色界诸天';N='无色界';D='幽冥诸趣';P='十方佛国';A='华严游历';M='譬喻之境'
add('sumeru','须弥山',C,'sumeru','一座世界的中轴。山体四面呈现不同宝色，日月与四洲围绕其周，山腰为四天王所居，山顶为三十三天。',[R('T01n0001','須彌山王入海',18),R('T29n1558','蘇迷盧處中',11)],features=['四宝山体','层级山腰','环山七海'],aliases=['妙高山','苏迷卢'])
add('jambudvipa','南赡部洲',C,'continent','人类活动和释迦牟尼说法的世界入口。地图中的人间道场由这里展开；佛典的四洲体系与现代地球模型分别理解。',[R('T01n0001','名閻浮提，其土',18),R('T29n1558','一南贍部洲',8)],parent='sumeru',features=['山河大地','人间诸国','道场入口'],aliases=['地球','人间','南阎浮提','阎浮提'])
for id,name,term,desc in [('purva','东胜身洲','名弗于逮','须弥山东方的大洲。《长阿含经》所用名称为弗于逮。'),('apara','西牛货洲','名俱耶尼','须弥山西方的大洲。《长阿含经》所用名称为俱耶尼。'),('uttara','北俱卢洲','名欝單曰','须弥山北方的大洲。经中描述其方形地域与不同于阎浮提的生活。')]:
    add(id,name,C,'continent',desc,[R('T01n0001',term,18)],parent='sumeru',notes='各部经论对四洲形状、译名与尺度有异说。此处采用《长阿含经》的方位关系，轮廓为示意。')
add('seven-ranges','七金山与七香海',C,'rings','须弥之外，七重金山与内海相间；最外为咸海、大洲与铁轮围山。此处选用《俱舍论》的层级展示。',[R('T29n1558','持雙等七唯金',11)],parent='sumeru',features=['七重环山','七重内海','外咸海'])
for i,(name,term) in enumerate([('持双山','踰健達羅'),('持轴山','伊沙馱羅山'),('担木山','朅地洛迦山'),('善见山','蘇達梨舍那'),('马耳山','頞濕縛羯拏'),('象鼻山','毘那怛迦山'),('持边山','尼民達羅山')]):
    add('range-'+str(i+1),name,C,'rings','环绕妙高山的七金山之一，由内向外逐层降低；山间有内海。',[R('T29n1558',term,11)],parent='seven-ranges',notes='名称采用常见汉译对照；海山距离与高度不换算为现实比例。')
add('iron-ring','铁围山',D,'iron','黑色山脉围合的幽暗边界。《地藏经》第五品说阎浮提东方有铁围山，山内有诸地狱。',[R('T13n0412','閻浮提東方有山')],[assembly('地藏经 · 地狱名号品','铁围山内的诸地狱','?法会=地藏经&品=5&句=1')],features=['黑色山壁','铁城关隘','地狱入口'],notes='《地藏经》记阎浮提东方；《俱舍论》将大地狱置于赡部洲下方，《长阿含经》另有两金刚山之间的叙述。总图是分层导航，不将异说合为一张实测地形。')
add('outer-ocean','外咸海',C,'ocean','四洲所在的广阔海域，外缘为铁轮围山；内侧连接七金山体系。',[R('T29n1558','分水甘醎',11)],parent='sumeru',features=['潮纹海面','海中岛屿'])
add('anavatapta','阿耨达池',C,'lake','雪山之上的清冷无热恼池，七宝围饰，四大河流由此流出。',[R('T01n0001','其山頂上有阿耨達池',18)],features=['雪峰','四向水道','澄净宝池'],aliases=['无热恼池'])
add('sun-moon','日月宫',C,'orbs','日月照临四洲，周行关系随佛典宇宙观展开；发光天体用于帮助辨认世界层次。',[R('T01n0001','閻浮提日中時',22)],notes='这是佛典宇宙观中的日月宫意象，不是现代天文学模型。')
add('four-kings','四天王天',H,'guardians','须弥山腰的四方守护世界。四天王及眷属居于山的层级，七金山亦有其所辖天众。',[R('T29n1558','四大天王及諸眷屬',11)],features=['四方宫门','山腰平台','四种宝色'])
add('trayastrimsa','忉利天',H,'heaven','须弥山顶的三十三天。中央有善见城，城中有善法堂，周围分布宝树、园林与浴池。这里也是《地藏经》的法会入口。',[R('T01n0001','其善見城內有善法堂',20),R('T13n0412','佛在忉利天')],[dz,assembly('华严经 · 升须弥山顶品','帝释宫中展开华严法会')],features=['须弥山顶','善见城','宝树池苑'],aliases=['三十三天','33天'],notes='三十三天是忉利天的名称，不是从人间向上数的三十三层天。三十二处与中央天主之处组成传统叙述；本图不为未核实的各处另造名称。')
add('sudarsana','善见城',H,'city','忉利天的中心城郭，七宝所成，重重栏楯、罗网、行树与铃饰遍布。',[R('T01n0001','三十三天城',20)],parent='trayastrimsa',features=['宝城四门','七重栏楯','宫阙'])
add('sudharma','善法堂',H,'hall','帝释与诸天集会的堂所。经中写金基、琉璃覆顶、宝柱与御座。',[R('T01n0001','其善見城內有善法堂',20),R('T01n0024','善法堂',6)],parent='trayastrimsa',notes='善法堂是帝释集会处，不据此断言《地藏经》佛陀的说法座就是帝释御座。',features=['宝柱','金基','琉璃殿顶'])
add('parijata','昼度树与石座',H,'sacred-tree','忉利天的香树与柔软石座。三十三天为母说法的另一经文记述，也把说法处联系到香树附近。',[R('T01n0001','又彼大樹枝條四布',20),R('T02n0099','驄色',19)],parent='trayastrimsa',features=['巨大花树','树下石座','宝光'])
for id,name,term in [('rough-grove','粗涩园','麤澁'),('painted-grove','画乐园','畫樂'),('mixed-grove','杂林园','名雜'),('joy-grove','大喜园','名曰大喜')]:
    add(id,name,H,'jewel-grove','忉利天善见城周围的园苑。宝树、重重围饰、池水与众鸟构成游观景象。',[R('T01n0001',term,20)],parent='trayastrimsa',features=['七宝行树','浴池','园门'])
for id,name,term,desc in [('yama','夜摩天','夜摩天宮寶莊嚴殿','欲界六天中的夜摩天。《华严经》以宝庄严殿为说法场景。'),('tushita','兜率天','兜率天宮','弥勒菩萨说法的天界；宝宫、莲华与行树见于上生经，亦为华严法会处。'),('nirmanarati','化乐天','樂變化天','欲界六天之一，名义与受用自化乐境有关。经论所述形制较少，采用开阔宝苑表现。'),('paranirmita','他化自在天','他化自在天王宮','欲界六天之上层，《华严经》十地品的说法场所。')]:
    refs=[R('T10n0279',term)] if id in ('yama','tushita','paranirmita') else [R('T29n1558',term,8)]
    asse=[] if id=='nirmanarati' else [assembly('华严经','此天宫中的华严法会')]
    if id=='tushita':refs.append(R('T14n0452','寶宮'));asse.append(assembly('弥勒上生经','宝宫中弥勒说法的境界'))
    add(id,name,H,'heaven',desc,refs,asse,features=['宝宫','空中园苑','层叠光云'])
forms=[('梵众天','梵眾天'),('梵辅天','梵輔天'),('大梵天','大梵天'),('少光天','少光天'),('无量光天','無量光天'),('极光净天','極光淨天'),('少净天','少淨天'),('无量净天','無量淨天'),('遍净天','遍淨天'),('无云天','無雲天'),('福生天','福生天'),('广果天','廣果天'),('无烦天','無煩天'),('无热天','無熱天'),('善现天','善現天'),('善见天','善見天'),('色究竟天','色究竟天')]
for i,(name,term) in enumerate(forms):
    layer='初禅' if i<3 else '二禅' if i<6 else '三禅' if i<9 else '四禅'
    add('form-'+str(i+1),name,F,'luminous',f'色界{layer}的天处。以光、清净与静定的空间意象供观览；五净居天由无烦天至色究竟天。',[R('T29n1558',term,8)],notes='此目录依《俱舍论》列十七处；同卷亦记录十六处的异说。建筑与光环为艺术意象，不据天名推定建筑实貌。',features=[layer,'静定光域','宝光层台'],aliases=['光音天'] if i==5 else [])
add('asanjna','无想有情处',F,'luminous','广果天中的特殊生处，作为广果天的关联条目，不另排成独立于本图十七处的第十八层。',[R('T29n1558','異熟居廣果',5)],parent='form-12',notes='色界天数在不同传统中有十六、十七、十八等数法。本图依选定论书分组，不暗示唯一体系。',aliases=['无想天'])
for id,name,term in [('infinite-space','空无边处','空無邊處'),('infinite-consciousness','识无边处','識無邊處'),('nothingness','无所有处','無所有處'),('neither-perception','非想非非想处','非想非非想處')]:
    add(id,name,N,'formless','无色界的定境类别。游览只呈现逐渐稀疏的光与留白，不设宫殿、土地或实体山体。',[R('T29n1558','無色界中都無有處',8),R('T29n1558',term,8)],notes='《俱舍论》明说无色界无方所，四类不因位置而分上下。地图中的位置只是目录入口，不能理解为物理天空的更高一层。',features=['无建筑','抽象光域','留白'])

add('jetavana','祇树给孤独园',E,'grove','舍卫国的林园道场。佛陀乞食归来，收衣钵、洗足、敷座而坐；从林荫小径进入讲堂，连接多部经典的法会。',[R('T08n0235','祇樹給孤獨園'),R('T12n0366','祇樹'),R('T10n0279','逝多林給孤獨園',60)],[assembly('金刚经','须菩提请问般若'),assembly('阿弥陀经','佛告舍利弗，宣说极乐国土'),assembly('华严经 · 入法界品','逝多林大庄严重阁')],features=['林荫小径','敷座讲堂','园林精舍'],aliases=['祇园','祇陀林','逝多林','给孤独园','启树几孤独园'])
add('vulture-peak','灵鹫山',E,'peak','王舍城附近的耆阇崛山，山顶开阔石坪面对层叠山谷。《法华经》从这里的大会展开。',[R('T09n0262','佛住王舍城')],[assembly('妙法莲华经','灵鹫山法会与虚空宝塔'),assembly('无量寿经','王舍城耆阇崛山大会')],features=['山脊步道','说法石坪','云中山谷'],aliases=['耆阇崛山'])
add('bamboo-grove','竹林精舍',E,'bamboo','王舍城迦兰陀竹园，竹影环绕的居止与说法之处。以竹径、僧房、院落和水池组织游览。',[R('T02n0099','佛住王舍城迦蘭陀竹園')],[assembly('杂阿含经','多部经的说法处')],features=['密竹','僧房','清池'],aliases=['迦兰陀竹园'])
add('bodhi-seat','菩提道场',E,'bodhi','摩竭提国阿兰若法菩提场。《华严经》呈现宝树、金刚地与摩尼光明的庄严；场景以菩提树和树下座为中心。',[R('T10n0279','阿蘭若法菩提場中',1)],[assembly('华严经 · 世主妙严品','始成正觉的菩提场')],features=['菩提大树','金刚座','宝幢'],notes='此模型采用《华严经》的经中庄严意象，并非对菩提伽耶遗址的考古复原。')
add('deer-park','鹿野苑',E,'deer','波罗奈国仙人住处的鹿野苑，林地与开阔草坪交错，是转法轮叙事的重要场所。',[R('T02n0099','鹿野苑',15),R('T02n0099','世尊告五比丘',15)],[assembly('杂阿含经 · 转法轮','五比丘与四圣谛')],features=['鹿群','林间说法地','草径'])
add('sala-grove','娑罗双树',E,'sala','拘尸那国河边的娑罗树林，双树间是涅槃经的大会场景。平静河岸、成对树木和花瓣构成肃静空间。',[R('T12n0374','娑羅雙樹間')],[assembly('大般涅槃经','临涅槃时的最后问法')],features=['双树','河岸','飘花'])
add('amra-grove','庵罗树园',E,'grove','毗耶离的庵罗树园，维摩诘经开篇的佛陀说法处。园林大会与城内居士之室是同经中的两个不同场景。',[R('T14n0475','毘耶離菴羅樹園')],[assembly('维摩诘经 · 佛国品','宝积献盖与净土问答')],features=['果树林','讲座','林间庭院'])
add('vimalakirti-house','维摩诘方丈',E,'chamber','毗耶离城中的居士之室。以空室、门廊与不可思议的扩展空间，呈现文殊问疾及不二法门的场景。',[R('T14n0475','空其室內')],[assembly('维摩诘经','文殊问疾、不二法门、香积佛品')],features=['空室','高座','敞开门庭'])
add('music-tree','广严城乐音树下',E,'sacred-tree','广严城中，佛陀于乐音树下被无量大众围绕，说药师琉璃光如来的本愿功德。',[R('T14n0450','住樂音樹下')],[assembly('药师经','曼殊室利请问诸佛名号本愿')],features=['大树','城郊','开阔讲席'])
add('kapilavastu','迦毗罗卫尼拘律园',E,'grove','迦毗罗卫国的尼拘律园，树冠舒展，林间留有集会与经行的空间。',[R('T02n0099','迦毘羅衛國尼拘律園')],[assembly('杂阿含经','尼拘律园中的相关经文')],features=['榕树气根','林荫','经行路'])
add('lanka','楞伽山',E,'coastal','南海滨的楞伽山顶，以宝花庄严；大慧菩萨为上首的大会在此展开。',[R('T16n0670','南海濱楞伽山頂')],[assembly('楞伽经','大慧菩萨请问')],features=['临海峭壁','山顶花台','潮汐'])
add('ketumati','翅头末城',E,'city','弥勒下生成佛经中的未来城邑：七宝楼阁、宽阔道路、明珠柱与金沙覆地。',[R('T14n0454','名翅頭末')],[assembly('弥勒下生成佛经','未来弥勒成佛的世界')],features=['宽阔街道','珠柱','城门'],notes='这是经典中的未来叙事场景，不作为当前现实城市定位。')
add('dragon-flower','龙华树下',E,'sacred-tree','未来弥勒菩萨于龙华菩提树下成道，三会说法的场景由此展开。',[R('T14n0454','龍華菩提樹下')],[assembly('弥勒下生成佛经','龙华树下成道与说法')],parent='ketumati',features=['龙华大树','宝花','树下台座'])

add('hells','八热地狱',D,'hell','八大热地狱及附属增地狱的导航入口。以黑石、铁城、火光与裂地表现各处环境。',[R('T29n1558','七㮈落迦在無間上',11),R('T01n0001','彼有八大地獄',19)],[assembly('地藏经 · 地狱名号品','进入现有经文法会','?法会=地藏经&品=5&句=1')],notes='八热的译名与方位依所引经论有差别；此处用《俱舍论》的常用译名，并与《地藏经》的名号体系分别保存。')
for id,name,term,desc in [('reviving','等活地狱','等活','反复苦受的地狱，环境采用裂开的黑石台地与循环火光。'),('black-cord','黑绳地狱','黑繩','以黑绳标界的苦处，模型以交错黑线与铁壁强调其名称意象。'),('crushing','众合地狱','眾合','山壁聚合挤压的环境，以对峙巨岩与狭窄峡道构造。'),('crying','号叫地狱','號叫','铁室与火热围合的环境，深色城墙间透出炽光。'),('great-crying','大叫地狱','大叫','更深重的封闭火境，以多重铁城和回廊表现。'),('heating','炎热地狱','炎熱','持续炎热的地狱，黑岩地表与火流相间。'),('great-heating','极热地狱','極熱','强烈热苦的境界，以赤热峰壁与火柱表现。'),('avici','无间地狱','阿鼻旨','无间断受苦之处。《俱舍论》列于八热地狱最深层；图中保留独立入口。')]:
    add(id,name,D,'hell',desc,[R('T29n1558',term,11)],parent='hells',features=['铁城','黑石','火光'],aliases=['阿鼻地狱'] if id=='avici' else [])
for i,(name,term) in enumerate([('頞部陀','頞部陀'),('尼剌部陀','尼剌部陀'),('頞唽吒','頞唽吒'),('臛臛婆','臛臛婆'),('虎虎婆','虎虎婆'),('嗢钵罗','嗢鉢羅'),('钵特摩','鉢特摩'),('摩诃钵特摩','摩訶鉢特摩')]):
    add('cold-'+str(i+1),name+'寒地狱',D,'ice','八寒地狱之一。经论依寒苦所致的身声变化立名；场景以寒雾、冰壁和冻结裂隙表现。',[R('T29n1558',term,11)],parent='hells',features=['冰壁','冷雾','冻结裂隙'])
add('karma-ocean','业海',D,'karma','《地藏经》婆罗门女念佛后所见的海边境界，海水涌沸，恶兽与鬼王的叙事在此发生。',[R('T13n0412','到一海邊')],[assembly('地藏经 · 忉利天宫神通品','婆罗门女与无毒鬼王问答','?法会=地藏经&品=1&章节=业海问答')],features=['暗红海面','黑色海岸','业火'])
add('asura','阿修罗境',D,'asura','海与须弥山系相关的阿修罗居处，诸经又记其与天众的争战。以海下宫城与峭壁表现这一类境界。',[R('T01n0024','大海之下，有鞞摩質多羅阿修羅王',5)],features=['海下宫城','深海光','悬崖'])
add('naga','龙宫',D,'undersea','起世经中龙族所居的宫殿与海域。水光穿过宝柱，海下园林围绕宫门。',[R('T01n0024','有娑伽羅龍王宮殿')],features=['水下宫门','宝柱','水纹光'])
add('garuda','金翅鸟林',D,'peak','起世经叙述龙与金翅鸟的住处和关系；模型以海滨巨树、山崖与高空展翼的轮廓组织环境。',[R('T01n0024','金翅鳥')],features=['巨树','崖台','海岸'])
add('preta','饿鬼界',D,'wilderness','诸鬼的住处不能只画成一座地下城；论书说本处在琰魔王国，又散居各处。以干涸土地和遥远城影表现。',[R('T29n1558','諸鬼本處琰魔王國',11)],features=['干涸河床','荒原','遥远城影'])
add('animals','傍生诸境',D,'deer','水、陆、空皆有傍生住处。这里把海湾、森林与飞鸟的生态环境作为进入这一趣的窗口。',[R('T29n1558','傍生住處謂水陸空',11)],features=['林海','水岸','飞鸟'],aliases=['畜生道'])

add('sukhavati','极乐世界',P,'pureland','西方阿弥陀佛说法的国土。七重栏楯、罗网与行树围绕七宝池，四色莲华与宝楼阁映照水面。',[R('T12n0366','有世界名曰極樂'),R('T12n0366','七寶池')],[assembly('阿弥陀经','在祇园宣说的西方国土'),assembly('无量寿经','国土庄严与本愿'),assembly('观无量寿佛经','诸观中的宝地、宝树、宝池')],features=['七宝池','四色莲华','七重行树'],notes='净土在经中的方位关系不换算为可测的宇宙坐标；地图将十方佛国单独分组。',aliases=['西方极乐','安乐国'])
add('lotus-pools','七宝莲池',P,'lotus','极乐世界的池底金沙、四边宝阶与四色莲华；水声与宝树微风共同构成经文的感官景象。',[R('T12n0366','七寶池')],parent='sukhavati',features=['金色池底','四色莲华','宝阶'])
add('jewel-trees','宝树罗网',P,'jewel-grove','极乐国土的重重行树与罗网。《观无量寿佛经》还以观想展开宝树与光明。',[R('T12n0366','七重欄楯'),R('T12n0365','寶樹')],parent='sukhavati',features=['宝树','珠网','风铃'])
add('vaidurya','净琉璃世界',P,'crystal','东方药师佛的国土，以琉璃为地、金绳界道，城阙宫阁及罗网皆七宝所成。',[R('T14n0450','有世界名淨琉璃'),R('T14n0450','琉璃為地')],[assembly('药师经','十二大愿与净琉璃国土')],features=['琉璃大地','金绳界道','透明宫阙'])
add('abhirati','妙喜世界',P,'pureland','无动佛的国土，在维摩诘经中被示现给大众。《阿閦佛国经》以阿比罗提之名展开其本愿与国土。',[R('T14n0475','有國名妙喜'),R('T11n0313','阿比羅提')],[assembly('维摩诘经 · 见阿閦佛品','示现妙喜国土'),assembly('阿閦佛国经','阿閦佛本愿与国土')],features=['宝阶','平整国土','庄严林苑'],aliases=['阿比罗提','阿閦佛国'])
add('fragrance','众香国',P,'fragrant','上方界分的香积佛国，楼阁、经行地与园苑皆以香作；以流动香云和花木围合的殿阁表现。',[R('T14n0475','有國名眾香')],[assembly('维摩诘经 · 香积佛品','取香饭与香为佛事')],features=['香云','花苑','香木楼阁'])
add('sumeru-sign','须弥相世界',P,'hall','维摩诘经中东方的佛国，佛号须弥灯王，以高广庄严的狮子座著称。',[R('T14n0475','有世界名須彌相')],[assembly('维摩诘经 · 不思议品','借来庄严高座')],features=['高广法座','层叠宫台','宝光'])
add('jewel-purity','宝净世界',P,'stupa','多宝如来过去成佛的国土。宝塔为听闻法华经而于说法处涌现的叙事与此相关。',[R('T09n0262','國名寶淨')],[assembly('法华经 · 见宝塔品','多宝如来与宝塔')],features=['宝塔','宝珠','悬空光环'])
add('huazang','华藏世界海',P,'lotus-cosmos','无数世界如帝网分布于香水海，重重莲华承托世界种。以层层莲瓣、光网和浮动世界表现相互映现。',[R('T10n0279','香水海，在華藏',8)],[assembly('华严经 · 华藏世界品','普贤菩萨宣说世界海')],features=['莲华世界种','香水海','帝网光线'])
add('fragrant-ocean','无边妙华光香水海',P,'lotus-cosmos','华藏世界海中央的香水海，其上大莲华承托普照十方炽然宝光明世界种。',[R('T10n0279','名：無邊妙華光',8)],parent='huazang',features=['中央香海','大莲华','世界光层'])
add('many-treasures','虚空宝塔',P,'stupa','法华经中从地涌出的多宝塔住于空中。此场景表现宝塔与虚空会座，不把它当作固定地理地点。',[R('T09n0262','從地踊出',4)],[assembly('法华经 · 见宝塔品','多宝塔中二佛并坐的叙事')],features=['七宝塔','悬空平台','宝铃'])

add('universal-light','普光明殿',A,'hall','华严经中位于菩提场的普光明殿，佛坐莲华藏狮子之座，众菩萨从他方来集。',[R('T10n0279','於普光明殿坐',12)],[assembly('华严经','普光明殿诸会')],features=['莲华座','宝殿','光幢'])
add('potalaka','补怛洛迦山',A,'coastal','善财童子参访观自在菩萨之处。山中林木、岩谷、泉流与石座围合成临海清幽之境。',[R('T10n0279','名：補怛洛迦',68),R('T10n0279','泉流池沼悉具足',68)],[assembly('华严经 · 入法界品','善财参观自在菩萨')],features=['海崖','岩谷泉流','树荫石座'],notes='依经中补怛洛迦山造境，不将画面称为现代普陀山的地理复原。',aliases=['普陀洛迦'])
for id,name,term,desc in [('qingliang','清凉山','名：清涼山','文殊师利与菩萨众常住说法的山地。'),('vajra-mountain','金刚山','名：金剛山','海中法起菩萨及其眷属所住之处。'),('narayana','那罗延窟','名：那羅延窟','震旦国的菩萨住处，依山窟意象呈现。'),('oxhead','牛头山','名：牛頭山','疏勒国所记的菩萨住处。'),('cetiya','支提山','名：支提山','东南方天冠菩萨与眷属常住之山。'),('light-mountain','光明山','名：光明山','西南方贤胜菩萨常住说法的山地。'),('wind-fragrance','香风山','名：香風山','西北方香光菩萨与眷属所住的山地。'),('fragrance-mountain','香积山','名：香積山','北方香象菩萨与眷属所住的山地。')]:
    add(id,name,A,'cave' if id=='narayana' else 'peak',desc,[R('T10n0279',term,45)],[assembly('华严经 · 诸菩萨住处品','经中所列菩萨住处')],features=['山林','石台','云谷'],notes='经文提供名称、方向或住众；峰形、建筑与步道属于艺术补足，不自动等同现代同名景点。')
for id,name,term,desc,model in [('sea-gate','海门国','至海門國','善财参访海云比丘、观大海的所在。','coastal'),('forest-city','住林城','至住林城','善财参访解脱长者的城邑。','city'),('ishana','伊沙那聚落','名：伊沙那','善财参访胜热婆罗门之处。','wilderness'),('tower','毗卢遮那庄严藏楼阁','名：毘盧遮那莊嚴藏','海岸国大庄严园中的广大楼阁；善财入内见重重无碍境界。','tower')]:
    add(id,name,A,model,desc,[R('T10n0279',term)],[assembly('华严经 · 入法界品','善财童子参访善知识')],features=['参访小径','经中地标','层叠空间'])
add('suffering-sea','苦海',M,'metaphor','以渡海表现生死流转、烦恼与求解脱的譬喻。海上舟灯与遥远彼岸供人观照，不把它安置为四洲旁的一片实体海域。',[R('T10n0279','云何能度生死海',62)],features=['舟灯','海面','彼岸微光'],notes='此处是譬喻造境，不是佛典宇宙地理中的固定水域；与《地藏经》婆罗门女所见业海分别呈现。',aliases=['生死海','彼岸'])
add('phantom-city','化城与宝所',M,'phantom','法华经以险路、化城与宝所譬喻引导众生的方便。游览在荒路中的城门和远方光明之间展开。',[R('T09n0262','於險道中過三百由旬')],[assembly('法华经 · 化城喻品','导师化城令众暂息')],features=['荒路','化城','远方宝光'],notes='化城是经文中的譬喻叙事，不据此指定现实地理坐标。')


add('world-system','一世界',C,'sumeru','以一须弥山、四大洲、一日月及相关天界为基本单位。由此逐级展开小千、中千与三千大千世界。',[R('T01n0001','如一日月周行四天下',18)],features=['一须弥山','四大洲','一日月'],notes='一世界是本图采用的基本计数单位；并非一颗现代天文学意义的行星。')
add('wind-wheel','风轮',C,'foundation','器世间下方的承托层。《俱舍论》说风轮依止虚空而生，处于水轮之下，体性坚密。',[R('T29n1558','風輪最居下',11),R('T29n1558','依止虛空有風輪生',11)],features=['虚空所依','最下承托','流动纹理'],notes='风轮不是普通大气的天气云层。流动纹理是解释层次的艺术图示，不表示经文规定的外观。')
add('water-wheel','水轮',C,'foundation','风轮之上的水轮。经论叙述积水成轮，上部凝结成金，其余为水轮。',[R('T29n1558','次上水輪深',11),R('T29n1558','起大雲雨澍風輪上',11)],features=['风轮之上','水体层','金轮之下'],notes='蓝色水纹及透明剖面属于艺术呈现，不将佛典由旬数直接换算为现实尺寸。')
add('gold-wheel','金轮与地表',C,'foundation','水轮上部凝结的金轮，承托须弥、七金山、四洲等地表结构。',[R('T29n1558','餘凝結成金',11),R('T29n1558','九山住金輪上',11)],features=['坚实承托','山海地表','世界剖面'],notes='参照《俱舍论》的金轮体系。截图中的地轮、金轮分层需保留不同传承的说明，本图不另造一层未经核实的金轮上地轮。')
for id,name,level,description in [('small-chiliocosm','小千世界',1,'一千个基本世界合为小千世界；可逐级进入其中的代表世界。'),('medium-chiliocosm','中千世界',2,'一千个小千世界合为中千世界，按此计数相当于一百万个基本世界。'),('great-chiliocosm','三千大千世界',3,'一千个中千世界合为大千世界，按此计数相当于十亿个基本世界；三千表示千的三重累进。')]:
    add(id,name,C,'cosmos',description,[R('T01n0001','是為小千世界',18),R('T29n1558','梵世各一千',11)],features=['逐级展开','世界群','代表世界入口'],aliases=['大千世界'] if level==3 else ['中世界'] if level==2 else [],notes='经典的世界聚合层级，不与太阳系、银河系或星系团直接等同。画面以一千个标记表示当前层的组成单位；不会声称实时绘出十亿个完整模型。')
# Art direction uses explicit paragraph IDs so repeated names cannot select an Asura passage.
art_direction=json.loads((OUT/'art-direction.json').read_text())
guide=json.loads((OUT/'sukhavati-guide.json').read_text())
for profile in art_direction['scenes']:
    if profile['id']=='sukhavati':profile['references'] += [ref for topic in guide['topics'] for ref in topic['references']]
    scene=next(s for s in scenes if s['id']==profile['id'])
    for item in profile['references']:
        p=next(p for p in docs[item['source']] if p['id']==item['paragraph'])
        term=item['anchor'];i=p['text'].index(term);start=max(0,i-35);end=min(len(p['text']),i+260)
        rid=f'{item["source"]}:{p["id"]}:{i}'
        evidence[rid]={'id':rid,'sourceId':item['source'],'paragraphId':p['id'],'juan':p['juan'],'anchor':term,'excerpt':p['text'][start:end],'excerptStart':start,'url':f'https://cbetaonline.dila.edu.tw/zh/T{item["source"].split("n")[1]}_{int(p["juan"]):03d}'}
        if rid not in scene['references']:scene['references'].append(rid)
    scene['features']=profile['canonical']
    scene['notes']='；'.join(profile['artistic'])+'。'

backgrounds={
 '须弥山海':('宇宙承托','须弥、山海与承托层按经论关系呈现；远处星光仅为辨识空间的艺术背景。'),
 '人间道场':('人间天际','山谷、林线与天空建立可游览的环境；未见经文确定的天气、时辰和建筑形制均属艺术补足。'),
 '欲界诸天':('天界光境','宝光、园苑和远处宫阙依所引经典取意；不以银河照片替代天界描述。'),
 '色界诸天':('清净光域','经论重点在静虑层次与生处，光晕和空阔天际是艺术意象，并非具体宫城考据。'),
 '无色界':('无方所','经论明说无色界无方所；无地面、山体、建筑和实体星球。光线仅作观想导航。'),
 '幽冥诸趣':('幽冥远境','按寒、热、海、荒原等分开造境；不同经典的方位说分别保留。'),
 '十方佛国':('佛国庄严','宝光、莲华与远处楼阁按各国土的经文意象组织；十方方位不换算为宇宙坐标。'),
 '华严游历':('华严远境','山海与重重空间对应所引场所；没有经文细节的形制以艺术补足标明。'),
 '譬喻之境':('譬喻造境','舟灯、雾境和彼岸用于表达经文譬喻，不当作实体宇宙地理。')}
for scene in scenes:
    label,note=backgrounds[scene['group']]
    scene['background']={'label':label,'note':note,'assigned':True}

data={'version':1,'reviewedAt':'2026-12-07','scope':'汉译佛典重点场景索引。已检索二十部经论，尚非全部大藏经的穷尽目录；无量世界以有限可游览意象呈现。','groups':[C,E,H,F,N,D,P,A,M],'sources':sources,'evidence':list(evidence.values()),'scenes':scenes,'rules':['经中法会发生地与经中描述的他方国土分别标注。','经论不同方位体系并列，不合成现实星球模型。','无色界不设置实体土地或宫殿。','三十三天即忉利天；苦海是譬喻，业海另列。','场景与出处可游览，不代表所有经文叙事已制作。']}
OUT.mkdir(parents=True,exist_ok=True)
if '--check' in sys.argv:
    assert json.loads((OUT/'catalog.json').read_text())==data,'目录与来源不一致'
else:
    (OUT/'catalog.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
print('场景',len(scenes),'经论',len(sources),'定位证据',len(evidence))
assert len({s['id'] for s in scenes})==len(scenes)
assert all(r in evidence for s in scenes for r in s['references'])
assert all(s['parent'] is None or s['parent'] in {x['id'] for x in scenes} for s in scenes)
