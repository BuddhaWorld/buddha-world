"""Package generated RGBA originals into runtime atlases without repainting their pixels."""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / 'apps/web/public/cast/celestial'
CONTENT = ROOT / 'content/art-reference/prerendered/celestial-assembly.json'
WORK = ROOT / 'work/celestial-assembly'
W, H, COLS, ROWS, PAD = 448, 672, 5, 2, 10

def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('prompts', type=Path)
    parser.add_argument('--partial', action='store_true', help='Prepare available artwork for work-in-progress review only')
    args = parser.parse_args()
    specification = json.loads(args.prompts.read_text())
    entries = specification['entries']
    available = [e for e in entries if (ART / (e['id'] + '.png')).exists()]
    if not args.partial:
        assert len(available) == 60, f'Expected 60 independent originals, found {len(available)}'
    assert available, 'No generated images available'
    WORK.mkdir(parents=True, exist_ok=True)
    (ART / 'thumbs').mkdir(exist_ok=True)
    paragraphs = {p['id']: p['text'] for p in json.loads((ROOT / 'content/sutras/dizang-jing/full-sutra.json').read_text())['chapters'][0]['paragraphs']}
    sources = {'天众':'pT13p0777c2705', '龙众':'pT13p0777c2705', '自然神众':'pT13p0778a0616', '鬼神众':'pT13p0778a0916'}
    pages, cells, audits, originals = [], [], [], []
    for page_index in range((len(available) + 9) // 10):
        canvas = Image.new('RGBA', (W * COLS, H * ROWS))
        page_name = f'assembly-{page_index + 1:02d}.webp'
        for local, e in enumerate(available[page_index * 10:page_index * 10 + 10]):
            source = ART / (e['id'] + '.png')
            image = Image.open(source)
            assert image.mode == 'RGBA', f'{source.name}: missing RGBA'
            alpha = image.getchannel('A')
            histogram = alpha.histogram()
            assert histogram[0] > image.width * image.height * .1, f'{source.name}: background is not transparent'
            box = alpha.point(lambda p: 255 if p > 12 else 0).getbbox()
            assert box, f'{source.name}: empty image'
            crop = image.crop(box)
            originals.append((e, crop.copy()))
            crop.thumbnail((W - PAD * 2, H - PAD * 2), Image.Resampling.LANCZOS)
            crop.save(ART / 'thumbs' / (e['id'] + '.webp'), format='WEBP', quality=88, method=6)
            x, y = (local % COLS) * W + (W - crop.width) // 2, (local // COLS + 1) * H - PAD - crop.height
            canvas.paste(crop, (x, y))
            paragraph = sources.get(e['family'], 'pT13p0778a2105')
            cells.append({'id':e['id'], 'name':e['name'], 'family':e['family'], 'page':page_index, 'cell':local,
                          'uv':[x/canvas.width, 1-(y+crop.height)/canvas.height, (x+crop.width)/canvas.width, 1-y/canvas.height],
                          'aspect':crop.width/crop.height, 'file':f'cast/celestial/{e["id"]}.png', 'thumbnail':f'cast/celestial/thumbs/{e["id"]}.webp',
                          'sourceParagraph':paragraph, 'appearance':e['description']})
            audits.append({'id':e['id'], 'size':list(image.size), 'alphaZeroFraction':histogram[0]/(image.width*image.height),
                           'sourceBox':list(box), 'sha256':sha(source)})
        atlas = ART / page_name
        canvas.save(atlas, format='WEBP', lossless=True, method=3)
        pages.append({'id':f'celestial-atlas-{page_index}', 'file':f'cast/celestial/{page_name}', 'width':canvas.width, 'height':canvas.height, 'sha256':sha(atlas)})
    assert len({a['sha256'] for a in audits}) == len(audits), 'Repeated source images'
    manifest = {'version':1, 'complete':len(cells)==60, 'count':len(cells), 'pages':pages, 'cells':cells,
                'sources':[{'paragraph':key, 'text':paragraphs[key]} for key in dict.fromkeys(c['sourceParagraph'] for c in cells)],
                'reference':'https://www.baus-ebs.org/sutra/jan-read/002/09.htm',
                'artistic':'依据本经诸天、龙众、鬼神、十四类自然神众及天龙八部名目设计；八部形貌参考佛教造像传统。六十位均为匿名会众，冠服、容貌、配色、持物和具体数量为艺术设定，不是经文规定。独立二维透明立绘，无真实侧背面或骨骼。'}
    CONTENT.write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n')
    (WORK/'image-audit.json').write_text(json.dumps({'count':len(audits),'unique':len(audits),'images':audits,'pages':pages},ensure_ascii=False,indent=2)+'\n')
    font_path='/System/Library/Fonts/PingFang.ttc'
    font=ImageFont.truetype(font_path, 19)
    overview=Image.new('RGB',(1800,280*((len(originals)+9)//10)), '#12282d')
    for i,(e,crop) in enumerate(originals):
        preview=crop.copy();preview.thumbnail((168,238),Image.Resampling.LANCZOS)
        ox=(i%10)*180+(180-preview.width)//2;oy=(i//10)*280+240-preview.height
        overview.paste(preview,(ox,oy),preview)
        ImageDraw.Draw(overview).text(((i%10)*180+10,(i//10)*280+250),f'{int(e["id"][-2:]):02d} {e["family"]}',font=font,fill='#f0dfb1')
    overview.save(WORK/'all-portraits.jpg',quality=95)
    for group in range((len(originals)+9)//10):
        sheet=Image.new('RGB',(1600,1060),'#173238');draw=ImageDraw.Draw(sheet)
        for j,(e,crop) in enumerate(originals[group*10:group*10+10]):
            preview=crop.copy();preview.thumbnail((300,476),Image.Resampling.LANCZOS)
            x=j%5*320+(320-preview.width)//2;y=j//5*530+480-preview.height
            sheet.paste(preview,(x,y),preview)
            draw.text((j%5*320+10,j//5*530+496),f'{e["id"][-2:]} {e["name"]}',font=font,fill='#f0dfb1')
        sheet.save(WORK/f'contact-{group+1:02d}.jpg',quality=94)
    print(json.dumps({'complete':len(cells)==60,'count':len(cells),'pages':len(pages),'runtimeBytes':sum((ROOT/'apps/web/public'/p['file']).stat().st_size for p in pages)},ensure_ascii=False))

if __name__=='__main__':
    main()
