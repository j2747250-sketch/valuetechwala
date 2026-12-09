#!/usr/bin/env python3
"""Download permitted product photos, validate and convert to local WebP assets."""
import argparse, concurrent.futures, io, json, pathlib, urllib.request, threading
from PIL import Image, ImageOps
ROOT=pathlib.Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(); parser.add_argument('--strict',action='store_true'); args=parser.parse_args()
entries=json.loads((ROOT/'image-sources.json').read_text()); Image.MAX_IMAGE_PIXELS=40_000_000
cache={}; lock=threading.Lock()
def valid(path):
    try:
        with Image.open(path) as im: im.verify(); return im.format=='WEBP'
    except Exception: return False
def fetch(url):
    with lock: cached=cache.get(url)
    if cached is not None: return cached
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; ValueTechWala catalogue image fetcher)','Accept':'image/webp,image/png,image/jpeg,image/*;q=0.8'})
    with urllib.request.urlopen(req,timeout=20) as res:
        data=res.read(15_000_001)
    if len(data)>15_000_000: raise ValueError('Image too large')
    with Image.open(io.BytesIO(data)) as raw:
        if raw.width<100 or raw.height<100: raise ValueError('Image too small')
        im=ImageOps.exif_transpose(raw).convert('RGBA'); im.thumbnail((900,900),Image.Resampling.LANCZOS)
        bg=Image.new('RGB',im.size,'white'); bg.paste(im,mask=im.getchannel('A')); buf=io.BytesIO(); bg.save(buf,'WEBP',quality=86,method=4); result=buf.getvalue()
    with lock: cache[url]=result
    return result
def process(entry):
    path=ROOT/entry['path']; path.parent.mkdir(parents=True,exist_ok=True)
    if valid(path): return {'id':entry['id'],'status':'existing'}
    errors=[]
    for url in entry['urls']:
        try:
            data=fetch(url); tmp=path.with_suffix('.tmp'); tmp.write_bytes(data); tmp.replace(path)
            return {'id':entry['id'],'status':'downloaded','source':url}
        except Exception as e: errors.append(f'{url}: {e}')
    return {'id':entry['id'],'status':'missing','errors':errors}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool: results=list(pool.map(process,entries))
missing=[r for r in results if r['status']=='missing']
for r in results: print(r['status'],r['id'],flush=True)
(ROOT/'image-download-report.json').write_text(json.dumps(results,indent=2))
print(f'{len(results)-len(missing)}/{len(results)} photos available locally')
if missing:
    print('Missing:',', '.join(r['id'] for r in missing)); print('See image-download-report.json; missing images use the website fallback.')
    if args.strict: raise SystemExit(1)
