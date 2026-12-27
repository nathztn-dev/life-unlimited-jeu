# mkdir glb, puis python3 telecharger.py 26e787f2 ... : télécharge dans glb/ les modèles choisis dans obj.json (8 premiers caractères).
import json,gzip,urllib.request,os,sys,concurrent.futures as cf
W=sys.argv[1:];R={r['uid'][:8]:r for r in json.load(open('obj.json'))}
if not os.path.exists('paths.json'): open('paths.json','wb').write(gzip.decompress(urllib.request.urlopen('https://huggingface.co/datasets/allenai/objaverse/resolve/main/object-paths.json.gz',timeout=60).read()))
P=json.load(open('paths.json'))
def g(k):
    u=R[k]['uid'];f=f'glb/{k}.glb'
    if not os.path.exists(f):
        b=urllib.request.urlopen('https://huggingface.co/datasets/allenai/objaverse/resolve/main/'+P[u],timeout=100).read();open(f,'wb').write(b)
    return k,os.path.getsize(f)//1024,R[k]['name']
with cf.ThreadPoolExecutor(8) as ex:
    for x in ex.map(g,W): print(x)
