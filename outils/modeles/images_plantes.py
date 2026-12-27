# À lancer après images_plantes.cjs, dans le même dossier.
from PIL import Image
import numpy as np,os
D='./';R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../')
F=['palmier_coco','palmier_penche','palmier_haut','palmier_courbe','bananier','monstera','arbuste_ile']
def blur(a,r):
    for ax in (0,1):
        p=np.pad(a,[(r+1,r) if i==ax else (0,0) for i in range(a.ndim)]);c=np.cumsum(p,ax);n=a.shape[ax]
        a=(np.take(c,range(2*r+1,2*r+1+n),ax)-np.take(c,range(0,n),ax))/(2*r+1)
    return a
A=np.zeros((1024,2048,4),'uint8')
for i,f in enumerate(F):
    a=np.asarray(Image.open(D+f'imp/{f}.png').convert('RGBA')).astype(float);al=a[...,3:]/255;pm=a[...,:3]*al
    pm=pm.reshape(512,2,512,2,3).mean((1,3));al=al.reshape(512,2,512,2,1).mean((1,3));col=pm/np.maximum(al,1e-3)
    fill=np.where(al>.05,col,0);m=(al>.05).astype(float)
    for r in (2,6,18,50):
        c=blur(fill*m,r);n=blur(m,r);fill=np.where(m>0,fill,c/np.maximum(n,1e-6));m=np.maximum(m,(n>1e-4).astype(float))
    A[(i//4)*512:(i//4)*512+512,(i%4)*512:(i%4)*512+512]=np.concatenate([np.clip(fill,0,255),np.clip(al*255*1.25,0,255)],-1)
A=Image.fromarray(A,'RGBA');A.save(R+'public/textures/ile_lointain.webp',quality=82,method=6,exact=True)
B=Image.new('RGB',(2048,1024),(150,190,215));B.paste(A,(0,0),A);B.resize((1400,700)).save(D+'imp.jpg')
