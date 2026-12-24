# our model on open photos: whole view, 2x parts, 3x parts. dump.py CKPT NAME LEVELS SETS
import torch,sys,glob,os,numpy as np,math
from PIL import Image
from transformers import AutoModelForObjectDetection as M
torch.set_num_threads(int(os.environ.get('T','2'))); ck,name,lv,sets=sys.argv[1],sys.argv[2],[int(c) for c in sys.argv[3]],sys.argv[4].split(','); assert 'sealed' not in sets
m=M.from_pretrained(ck).eval(); Z=640; os.makedirs(f'det/{name}',exist_ok=True)
def parts(w,h,n,sh=.2):
    if n==1: return [(0,0,w,h)]
    size=max(w,h)/(n-(n-1)*sh); c=max(1,math.ceil((w-size*sh)/(size*(1-sh))-.05)); r=max(1,math.ceil((h-size*sh)/(size*(1-sh))-.05)); pw,ph=min(size,w),min(size,h); at=lambda k,i,a,s:0 if k==1 else (a-s)*i/(k-1)
    return [(at(c,i,w,pw),at(r,j,h,ph),pw,ph) for j in range(r) for i in range(c)]
for s in sets:
    for f in sorted(glob.glob(f'/home/user/shelfcount/bench/{s}/photos/*.jpg')):
        im=Image.open(f).convert('RGB'); W,H=im.size; R=[]
        for n in lv:
            for x,y,w,h in parts(W,H,n):
                k=Z/max(w,h); a=Image.new('RGB',(Z,Z),(114,)*3); a.paste(im.resize((round(w*k),round(h*k)),Image.BICUBIC,box=(x,y,x+w,y+h)))
                with torch.inference_mode(),torch.autocast('cpu',dtype=torch.bfloat16): o=m(torch.from_numpy(np.array(a)).permute(2,0,1)[None].float()/255)
                p=o.logits[0,:,0].float().sigmoid().numpy(); b=o.pred_boxes[0].float().numpy()*Z/k; q=p>.05; p,b=p[q],b[q]
                X0=np.clip(b[:,0]-b[:,2]/2,0,w);Y0=np.clip(b[:,1]-b[:,3]/2,0,h);X1=np.clip(b[:,0]+b[:,2]/2,0,w);Y1=np.clip(b[:,1]+b[:,3]/2,0,h); e=max(w,h)*.006
                cut=((X0<=e)&(x>1))|((Y0<=e)&(y>1))|((X1>=w-e)&(x+w<W-1))|((Y1>=h-e)&(y+h<H-1))
                R.append(np.stack([X0+x,Y0+y,X1+x,Y1+y,p,np.full(len(p),n),cut],1))
        np.save(f'det/{name}/{os.path.basename(f)[:-4]}.npy',np.concatenate(R))
