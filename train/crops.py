# item cut-outs from the shelf photos, 112 px letterboxed, for teaching "looks the same"
import pickle,random,numpy as np,collections
from PIL import Image
I,A,na=pickle.load(open('pl/sub.pkl','rb')); ids=sorted(I); random.Random(5).shuffle(ids)
rng=random.Random(9); X=[];Y=[];P=[]; Z=112
for n,i in enumerate(ids[:1500]):
    im=Image.open(f'pl/img/{i}.jpg'); s=im.width/I[i]['width']; L=[a for a in A[i] if a[1] not in na]; c=collections.Counter(a[1] for a in L); L=[a for a in L if min(a[0][2:])*s>=18]; rng.shuffle(L); 
    k=collections.Counter(); 
    for (x,y,w,h),sku in L:
        if k[sku]>=6 or sum(k.values())>=48: continue
        if x*s>im.width-8 or y*s>im.height-8 or x+w<8 or y+h<8: continue
        k[sku]+=1; j=[rng.uniform(-.06,.06) for _ in range(4)]
        t=im.crop((max(0,(x+j[0]*w)*s),max(0,(y+j[1]*h)*s),min(im.width,(x+w+j[2]*w)*s),min(im.height,(y+h+j[3]*h)*s))); f=Z/max(t.size); t=t.resize((max(1,round(t.width*f)),max(1,round(t.height*f))),Image.BILINEAR); b=Image.new('RGB',(Z,Z),(114,)*3); b.paste(t,((Z-t.width)//2,(Z-t.height)//2)); X.append(np.asarray(b)); Y.append(sku); P.append(n)
np.savez('crops.npz',x=np.stack(X),y=np.array(Y),p=np.array(P)); print(len(X),len(set(Y)))
