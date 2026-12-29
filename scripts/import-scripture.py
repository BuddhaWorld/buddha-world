"""从已保存的佛典快照导入第一品；不联网，不改写原文。"""
from pathlib import Path
import hashlib, json, re, sys, xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
CH = ROOT / 'content/sutras/dizang-jing/chapters/01-daolitian'
SOURCE = CH / 'source/T13n0412.xml'
NS = {'t': 'http://www.tei-c.org/ns/1.0', 'c': 'http://www.cbeta.org/ns/1.0'}
tree = ET.parse(SOURCE)
chapter = tree.find('.//c:div', NS)
assert chapter is not None and chapter.find('t:head', NS).text == '忉利天宮神通品第一'
current_line = '0777c12'
paragraphs = []

def tag(el): return el.tag.split('}')[-1]

def extract(el, chars, lines):
    global current_line
    name = tag(el)
    if name in ('note', 'rdg', 'pb'): return
    if name == 'lb':
        if el.get('ed') == 'T': current_line = el.get('n')
        return
    if name == 'app':
        lemma = el.find('t:lem', NS)
        assert lemma is not None, '校勘缺少正文读法'
        extract(lemma, chars, lines)
        return
    if name == 'g': raise ValueError('存在需要人工处理的缺字')
    def append(text):
        for c in re.sub(r'\s+', '', text or ''):
            chars.append(c); lines.append(current_line)
    append(el.text)
    for child in el:
        extract(child, chars, lines)
        append(child.tail)

for el in chapter:
    if tag(el) == 'lb': current_line = el.get('n')
    if tag(el) != 'p': continue
    chars, lines = [], []
    extract(el, chars, lines)
    paragraphs.append({'id': el.get('{http://www.w3.org/XML/1998/namespace}id'), 'text': ''.join(chars), 'lines': lines})

# 顶层说话者与内层引语逐一核对；嵌套引语来自经文，不由程序生成。
top = {5:'shakyamuni',6:'manjushri',7:'shakyamuni',8:'manjushri',9:'shakyamuni',10:'shakyamuni',11:'shakyamuni',12:'shakyamuni',13:'shakyamuni',14:'shakyamuni',15:'shakyamuni'}
inner = {
 10: ['elder','lion-buddha'],
 11: ['elder'],
 12: ['brahmin','flower-buddha','brahmin','flower-buddha','brahmin','flower-buddha'],
 14: ['wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin','wudu','brahmin']
}
definitions = [
 ('assembly','忉利法会','heaven','如是我聞：',False),
 ('radiance','光明云起','heaven','是時，如來含笑',False),
 ('gathering','诸众来会','heaven','出如是等不可說不可說音已',False),
 ('dialogue','佛与文殊','heaven','爾時，釋迦牟尼佛告文殊',False),
 ('elder-vow','长者发愿','courtyard','「文殊師利！是地藏菩薩摩訶薩',True),
 ('remembering','圣女忆母','temple','「又於過去',True),
 ('meditation','返舍念佛','home','「時婆羅門女，尋禮佛已',True),
 ('ocean','业海问答','sea','忽見自身，到一海邊',True),
 ('great-vow','圣女立愿','temple','婆羅門女，尋如夢歸',True),
 ('revelation','本愿因缘','heaven','佛告文殊師利：「時鬼王無毒者',False)
]
fulltext = ''.join(p['text'] for p in paragraphs)
sections = []
for sid,name,scene,needle,past in definitions:
    assert fulltext.count(needle) == 1, needle
    sections.append({'id':sid,'name':name,'sceneId':scene,'startOffset':fulltext.index(needle),'past':past})
assert [s['startOffset'] for s in sections] == sorted(s['startOffset'] for s in sections)

segments, sentences, offset = [], [], 0
for pi,p in enumerate(paragraphs):
    text=p['text']; n=len(text)
    speakers=['narrator']*n
    if pi in top:
        first=text.find('「')
        assert first>=0
        for i in range(first,n): speakers[i]=top[pi]
    quoted=list(re.finditer('『[^』]*』',text))
    assert len(quoted)==len(inner.get(pi,[])), (pi,len(quoted),inner.get(pi))
    for match,speaker in zip(quoted,inner.get(pi,[])):
        for i in range(match.start(),match.end()): speakers[i]=speaker
    sentence_ranges=[]; pos=0
    for match in re.finditer(r'[。！？][』」]*',text):
        end=match.end()
        sentence_ranges.append((pos,end));pos=end
    if pos<n: sentence_ranges.append((pos,n))
    for si,(start,end) in enumerate(sentence_ranges):
        sentence_id=f"{p['id']}-s{si+1:02}"
        sentences.append({'id':sentence_id,'paragraphId':p['id'],'start':start,'end':end,'text':text[start:end]})
        cuts={start,end}
        cuts.update(i for i in range(start+1,end) if speakers[i]!=speakers[i-1])
        cuts.update(s['startOffset']-offset for s in sections if start<s['startOffset']-offset<end)
        intervals=sorted(cuts)
        for a,b in zip(intervals,intervals[1:]):
            while a<b:
                stop=min(a+76,b)
                if stop<b:
                    found=max(text.rfind(x,a+30,stop) for x in '，、；：')
                    if found>=0: stop=found+1
                if stop<b and text[stop] in '』」': stop+=1
                global_start=offset+a
                section=next(s for s in reversed(sections) if s['startOffset']<=global_start)
                speaker=speakers[a]
                segments.append({
                    'id':f"dz01-{p['id']}-c{a:04}",
                    'sentenceId':sentence_id,'paragraphId':p['id'],'start':a,'end':stop,
                    'sourceLocation':{'startLine':p['lines'][a],'endLine':p['lines'][stop-1]},
                    'text':text[a:stop],'speakerId':speaker,'sectionId':section['id'],'sceneId':('family' if any(needle in text[a:stop] for needle in ['其母信邪','是時聖女，廣說方便','而此女母','時婆羅門女，知母在世']) else section['sceneId']),
                    'eventId':f"event-{section['id']}",
                    'cameraId':('question' if speaker=='manjushri' else 'speaker' if speaker in ('elder','brahmin','wudu') else 'wide')
                })
                a=stop
    offset+=n
for sec in sections:
    sec['startIndex']=next(i for i,x in enumerate(segments) if x['sectionId']==sec['id'])
    sec['endIndex']=max(i for i,x in enumerate(segments) if x['sectionId']==sec['id'])
    del sec['startOffset']
payload={
 'id':'dizang-01','title':'地藏菩萨本愿经','chapter':'忉利天宫神通品第一',
 'source':{'name':'佛教电子佛典基金会校订本','edition':'大正新修大藏经第十三册第四一二号','snapshotDate':'2026-12-06','sha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'url':'https://github.com/cbeta-git/xml-p5a/blob/master/T/T13/T13n0412.xml','readerUrl':'https://cbetaonline.dila.edu.tw/zh/T0412_001','license':'保留原始文件头，限非商业使用。','editorialChoice':'正文采用校订读法，校勘与异文留在原始文件。'},
 'paragraphs':paragraphs,'sentences':sentences,'sections':sections,'segments':segments
}
assert ''.join(s['text'] for s in segments)==fulltext
if '--check' in sys.argv:
    assert json.loads((CH/'scripture.json').read_text()) == payload, '经文产物已过期或被修改，请重新导入并审阅'
    assert (CH/'source/chapter.txt').read_text() == '\n'.join(p['text'] for p in paragraphs)+'\n'
    print('底本与分句产物一致。')
    sys.exit(0)
(CH/'scripture.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n')
(CH/'source/chapter.txt').write_text('\n'.join(p['text'] for p in paragraphs)+'\n')
print(f'已导入第一品：{len(paragraphs)} 段、{len(sentences)} 句、{len(segments)} 屏；原文完整覆盖。')
