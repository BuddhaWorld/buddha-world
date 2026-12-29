from pathlib import Path
import xml.etree.ElementTree as E,json,re,hashlib
src=Path('content/sutras/dizang-jing/chapters/01-daolitian/source/T13n0412.xml');root=E.parse(src);ns={'t':'http://www.tei-c.org/ns/1.0','c':'http://www.cbeta.org/ns/1.0'}
def text(el):
 tag=el.tag.split('}')[-1]
 if tag in ['note','rdg','lb','pb','mulu','milestone','juan']:return ''
 if tag=='app':return text(el.find('t:lem',ns))
 if tag=='g':raise ValueError('需处理缺字')
 return re.sub(r'\s+','',(el.text or '')+''.join(text(x)+(x.tail or '') for x in el))
Path('work/research').mkdir(parents=True,exist_ok=True)
chapters=[]
for idx,c in enumerate(root.findall('.//c:div',ns)):
 if c.get('type')!='pin':continue
 ps=[{'id':x.get('{http://www.w3.org/XML/1998/namespace}id',f'p{i}'),'text':text(x)} for i,x in enumerate(c) if x.tag.split('}')[-1] in ['p','lg']]
 chapters.append({'number':len(chapters)+1,'title':text(c.find('t:head',ns)),'paragraphs':ps,'text':'\n'.join(x['text'] for x in ps)})
assert len(chapters)==13
out={'source':str(src),'sha256':hashlib.sha256(src.read_bytes()).hexdigest(),'chapters':chapters}
Path('content/sutras/dizang-jing/full-sutra.json').write_text(json.dumps(out,ensure_ascii=False,indent=2)+'\n')
for c in chapters:Path(f"work/research/第{c['number']:02}品.txt").write_text(c['title']+'\n'+c['text'])
print([(c['number'],c['title'],len(c['text'])) for c in chapters])
