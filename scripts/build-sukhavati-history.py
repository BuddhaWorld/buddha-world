"""Validate and index the sources used by the Pure Land conversations."""
from pathlib import Path
import hashlib,json,sys,xml.etree.ElementTree as ET
base=Path(__file__).resolve().parent.parent
catalog=json.loads((base/'content/world-atlas/catalog.json').read_text())
dialogues=json.loads((base/'content/world-atlas/sukhavati-conversations.json').read_text())
raw=(base/dialogues['history']['file']).read_bytes()
NS={'t':'http://www.tei-c.org/ns/1.0'}
def clean(e):
    tag=e.tag.split('}')[-1]
    if tag in ('note','rdg','mulu','foreign'):return ''
    if tag=='app':
        lemma=e.find('t:lem',NS);return clean(lemma) if lemma is not None else ''
    return (e.text or '')+''.join(clean(c)+(c.tail or '') for c in e)
paragraphs={e.get('{http://www.w3.org/XML/1998/namespace}id'):''.join(clean(e).split()) for e in ET.fromstring(raw).findall('.//t:body//t:p',NS)}
refs={}
for group in dialogues['groups']:
    assert len(group['members'])>=3 and len(group['turns'])>=4
    names={m['name'] for m in group['members']}
    assert all(turn[0] in names for turn in group['turns'])
    for ref in group['refs']:
        key=ref['source']+':'+ref['paragraph']+':'+ref['anchor']
        if ref['source']=='X78n1549':
            text=paragraphs[ref['paragraph']];pos=text.find(ref['anchor']);assert pos>=0,ref
            excerpt=text[max(0,pos-35):pos+len(ref['anchor'])+85]
            item={**ref,'title':'净土圣贤录','kind':'后世传记','excerpt':excerpt,'url':'https://cbetaonline.dila.edu.tw/zh/X78n1549_'+ref['paragraph'][4:12]}
        else:
            evidence=next(e for e in catalog['evidence'] if e['sourceId']==ref['source'] and e['paragraphId']==ref['paragraph'])
            source=next(s for s in catalog['sources'] if s['id']==ref['source'])
            item={**ref,'title':source['title'],'kind':'佛说经文','excerpt':evidence['excerpt'],'url':evidence['url']}
        refs[key]=item
out={'historySha256':hashlib.sha256(raw).hexdigest(),'references':refs}
target=base/'content/world-atlas/sukhavati-history-index.json';encoded=json.dumps(out,ensure_ascii=False,indent=2)+'\n'
if '--check' in sys.argv:assert target.read_text()==encoded,'会友来源索引需要重建'
else:target.write_text(encoded)
print('十组会友来源、说话人和对白核对通过。')
