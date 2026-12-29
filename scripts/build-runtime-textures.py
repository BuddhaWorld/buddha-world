"""Create reproducible delivery copies; keep all source artwork unchanged."""
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'apps/web/public'
MANIFEST = ROOT / 'content/art-reference/runtime-textures.json'
RECIPE = 'webp-v1-m3-lossless45-high90-compact82'

files = set()
for folder in ['cast/prerendered', 'cast', 'stories', 'textures', 'atlas-materials', 'hells']:
    for path in (PUBLIC / folder).glob('*'):
        if path.suffix.lower() in {'.png', '.webp', '.jpg', '.jpeg'}:
            files.add(path.relative_to(PUBLIC).as_posix())
for path in (PUBLIC / 'cast/celestial').glob('assembly-*.webp'):
    files.add(path.relative_to(PUBLIC).as_posix())

old = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
entries = {}
def process(source):
    path = PUBLIC / source
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    previous = old.get(source)
    if previous and previous.get('recipe') == RECIPE and previous['sourceSha256'] == digest and all((PUBLIC / previous[k]['file']).exists() for k in ['high', 'compact']):
        return source, previous
    with Image.open(path) as original:
        source_image = original.convert('RGBA' if 'A' in original.getbands() else 'RGB')
        protected = source.startswith('cast/prerendered/') or source == 'textures/celestial-cloud.png'
        normal = '-normal.' in source
        entry = {'recipe': RECIPE, 'sourceSha256': digest, 'sourceBytes': path.stat().st_size}
        for profile in ['high', 'compact']:
            image = source_image.copy()
            limit = max(image.size) if profile == 'high' else (1280 if protected else 1120 if '/celestial/' in source else 1024)
            image.thumbnail((limit, limit), Image.Resampling.LANCZOS)
            relative = Path('runtime-textures') / profile / digest[:12] / Path(source).with_suffix('.webp')
            target = PUBLIC / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            # The accepted faces, hand details and cloud colours are lossless at full size.
            image.save(target, 'WEBP', lossless=protected or normal, quality=45 if protected or normal else (90 if profile == 'high' else 82), method=3, exact=True)
            if profile == 'high' and target.stat().st_size >= path.stat().st_size:
                target.unlink()
                relative = Path(source)
                target = path
            entry[profile] = {'file': relative.as_posix(), 'bytes': target.stat().st_size, 'width': image.width, 'height': image.height}
        return source, entry

with ThreadPoolExecutor(max_workers=4) as pool:
    for future in as_completed([pool.submit(process, source) for source in sorted(files)]):
        source, entry = future.result()
        entries[source] = entry
        print(source, flush=True)
# Publish a complete, deterministic manifest only after every conversion succeeds.
temporary_manifest = MANIFEST.with_suffix('.json.tmp')
temporary_manifest.write_text(json.dumps(dict(sorted(entries.items())), ensure_ascii=False, indent=2) + '\n')
temporary_manifest.replace(MANIFEST)
print(json.dumps({'sources': len(entries), 'originalMiB': sum(e['sourceBytes'] for e in entries.values()) / 2**20,
                  'highMiB': sum(e['high']['bytes'] for e in entries.values()) / 2**20,
                  'compactMiB': sum(e['compact']['bytes'] for e in entries.values()) / 2**20}))
