# python3 lister_hf.py 'marble|tiles' felsager/polyhaven_1k : textures Poly Haven (CC0) disponibles sur Hugging Face.
import json,sys,urllib.request,re
def tree(r,p=''):
    u=f'https://huggingface.co/api/datasets/{r}/tree/main/{p}?recursive=true&limit=1000';out=[]
    while u and len(out)<40000:
        q=urllib.request.urlopen(u,timeout=30);out+=json.load(q);l=q.headers.get('Link') or '';m=re.search('<([^>]+)>; rel="next"',l);u=m and m.group(1)
    return out
for r in sys.argv[2:]:
    try: t=tree(r)
    except Exception as e: print(r,'ERR',e);continue
    f=[x for x in t if x['type']=='file'];print('==',r,len(f),[x['path'] for x in f[:4]])
    hit=[x for x in f if re.search(sys.argv[1],x['path'],re.I)]
    for x in hit[:60]: print('  ',x['path'],x['size']//1024,'K')
