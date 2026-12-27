# python3 outils/planche.py sortie colonnes nom1 nom2 ... : assemble les images s_<nom>.jpg en une planche.
import os,sys
from PIL import Image
D=os.environ.get('SORTIE',os.path.join(os.path.dirname(os.path.abspath(__file__)),'sortie'))+'/';o,c,*N=sys.argv[1:];c=int(c);I=[Image.open(f'{D}s_{n}.jpg') for n in N];w=int(1920/c);h=int(w*I[0].height/I[0].width);S=Image.new('RGB',(w*c,h*-(-len(I)//c)))
for i,m in enumerate(I):S.paste(m.resize((w,h)),((i%c)*w,(i//c)*h))
S.save(D+o+'.jpg',quality=88)
