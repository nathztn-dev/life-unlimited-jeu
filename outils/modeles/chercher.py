# python3 chercher.py 'airplane|suitcase|...' : modèles libres (CC BY, CC0) d'Objaverse, écrits dans obj.json.
import sys,json,gzip,urllib.request,re,concurrent.futures as cf
P=re.compile(sys.argv[1],re.I)
def one(i):
    n=f'000-{i:03d}'
    for k in range(3):
        try: d=json.loads(gzip.decompress(urllib.request.urlopen(f'https://huggingface.co/datasets/allenai/objaverse/resolve/main/metadata/{n}.json.gz',timeout=60).read()));break
        except Exception as e: d=None
    if d is None: return [('ERR',n)]
    o=[]
    for u,m in d.items():
        if m.get('license') not in('by','cc0'): continue
        nm=m['name'];tg=' '.join(t['name'] for t in m.get('tags',[]))
        if P.search(nm): o.append(dict(uid=u,name=nm,lic=m['license'],faces=m.get('faceCount'),likes=m.get('likeCount'),views=m.get('viewCount'),user=m['user']['displayName'],url=m['viewerUrl'],tex=(m.get('archives',{}).get('glb')or{}).get('textureCount'),size=(m.get('archives',{}).get('glb')or{}).get('size'),th=[t['url'] for t in m['thumbnails']['images'] if 200<t['width']<700][:1],tags=tg[:120]))
    return o
R=[]
with cf.ThreadPoolExecutor(16) as ex:
    for o in ex.map(one,range(160)): R+=o
json.dump([r for r in R if isinstance(r,dict)],open('obj.json','w'));print(len(R),[r for r in R if not isinstance(r,dict)])
