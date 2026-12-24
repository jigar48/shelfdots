import torch,pickle,random,os,io,time,math,sys,copy,numpy as np
from PIL import Image,ImageFilter,ImageEnhance,ImageOps
from transformers import AutoModelForObjectDetection as M
torch.manual_seed(0); EP=float(os.environ.get('EP','4')); BS=4; SZ=640; OUT=os.environ.get('OUT','ck/a'); INIT=os.environ.get('INIT','ustc-community/dfine-small-coco')
I,A,na=pickle.load(open('pl/sub.pkl','rb'))
ids=sorted(I); random.Random(5).shuffle(ids); val=ids[:200]; tr=ids[200:]; neg=['neg/'+f for f in os.listdir('neg')]
extra=pickle.load(open(os.environ['EXTRA'],'rb')) if 'EXTRA' in os.environ else []   # (path,[xywh in image px],repeat)
def boxes(i):
    s=min(1,1600/max(I[i]['width'],I[i]['height'])); return np.array([a[0] for a in A[i]],float).reshape(-1,4)*s
def aug(im,b,rng):
    im=im.convert('RGB'); W,H=im.size; b=np.concatenate([b[:,:2],b[:,:2]+b[:,2:]],1) if len(b) else np.zeros((0,4))
    # crop: whole photo or part of it, so items show at many sizes
    if rng.random()<.72:
        f=rng.uniform(.28,1); ar=math.exp(rng.uniform(-.35,.35)); cw=min(W,W*f*ar); ch=min(H,H*f/ar)
        x0=rng.uniform(0,W-cw); y0=rng.uniform(0,H-ch); im=im.crop((int(x0),int(y0),int(x0+cw),int(y0+ch))); x0,y0=int(x0),int(y0); w,h=im.size
        ar0=(b[:,2]-b[:,0])*(b[:,3]-b[:,1]); c=b-[x0,y0,x0,y0]; c[:,[0,2]]=c[:,[0,2]].clip(0,w); c[:,[1,3]]=c[:,[1,3]].clip(0,h)
        k=((c[:,2]-c[:,0])*(c[:,3]-c[:,1]))>.3*np.maximum(ar0,1); b=c[k]
    if rng.random()<.5: im=ImageOps.mirror(im); b=b[:,[2,1,0,3]]*[-1,1,-1,1]+[im.width,0,im.width,0]
    # letterbox on a grey square, sometimes shrunk
    s=SZ/max(im.size)*(rng.uniform(.45,1) if rng.random()<.25 else 1); im=im.resize((max(8,int(im.width*s)),max(8,int(im.height*s))),Image.BILINEAR); b=b*s
    if rng.random()<.5:
        im=ImageEnhance.Brightness(im).enhance(rng.uniform(.35,1.5)); im=ImageEnhance.Contrast(im).enhance(rng.uniform(.6,1.4)); im=ImageEnhance.Color(im).enhance(rng.uniform(.2,1.6))
    if rng.random()<.15: im=im.filter(ImageFilter.GaussianBlur(rng.uniform(.5,2)))
    if rng.random()<.08: im=ImageOps.grayscale(im).convert('RGB')
    ox=rng.randint(0,SZ-im.width); oy=rng.randint(0,SZ-im.height); 
    if rng.random()<.7: ox=oy=0
    c=Image.new('RGB',(SZ,SZ),(114,114,114)); c.paste(im,(ox,oy)); a=np.asarray(c,np.float32)/255
    if rng.random()<.2: a=np.clip(a+np.random.randn(*a.shape)*rng.uniform(.01,.07),0,1).astype(np.float32)
    b=b+[ox,oy,ox,oy]; k=((b[:,2]-b[:,0])>4)&((b[:,3]-b[:,1])>4); b=b[k]
    return torch.from_numpy(a).permute(2,0,1).float(),torch.tensor(np.stack([(b[:,0]+b[:,2])/2,(b[:,1]+b[:,3])/2,b[:,2]-b[:,0],b[:,3]-b[:,1]],1)/SZ,dtype=torch.float32).reshape(-1,4)
class D(torch.utils.data.IterableDataset):
    def __iter__(s):
        rng=random.Random(time.time())
        items=[('pl',i) for i in tr]+[('neg',n) for n in neg]+[('ex',k) for k,e in enumerate(extra) for _ in range(e[2])]
        while True:
            rng.shuffle(items)
            for k,i in items:
                if k=='pl': yield aug(Image.open(f'pl/img/{i}.jpg'),boxes(i),rng)
                elif k=='neg': yield aug(Image.open(i),np.zeros((0,4)),rng)
                else: yield aug(Image.open(extra[i][0]),np.array(extra[i][1],float).reshape(-1,4),rng)
def col(z): return torch.stack([a for a,_ in z]),[dict(class_labels=torch.zeros(len(b),dtype=torch.long),boxes=b) for _,b in z]
if __name__=='__main__':
    m=M.from_pretrained(INIT,num_labels=1,ignore_mismatched_sizes=True,num_queries=500); m.train(); m=m.to(memory_format=torch.channels_last)
    for n,p in m.named_parameters():
        if 'backbone' in n and any(k in n for k in ('embedder','stages.0','stages.1')): p.requires_grad_(False)
    for k in m.modules():
        if isinstance(k,torch.nn.BatchNorm2d): k.eval()
    N=len(tr)+len(neg)+sum(e[2] for e in extra); steps=int(N*EP/BS); bb=[p for n,p in m.named_parameters() if 'backbone' in n and p.requires_grad]; hd=[p for n,p in m.named_parameters() if 'backbone' not in n]
    L=float(os.environ.get('LR','2e-4')); opt=torch.optim.AdamW([dict(params=bb,lr=L/4),dict(params=hd,lr=L)],weight_decay=1e-4)
    sch=torch.optim.lr_scheduler.LambdaLR(opt,lambda s:min(1,(s+1)/100)*(.03+.97*.5*(1+math.cos(math.pi*min(1,s/steps)))))
    ema=copy.deepcopy(m).eval(); t0=time.time(); run=0; print('steps',steps,flush=True)
    for s,(x,l) in enumerate(torch.utils.data.DataLoader(D(),batch_size=BS,num_workers=1,collate_fn=col,prefetch_factor=4)):
        if s>=steps: break
        with torch.autocast('cpu',dtype=torch.bfloat16): o=m(x.to(memory_format=torch.channels_last),labels=l)
        if torch.isfinite(o.loss): o.loss.backward(); torch.nn.utils.clip_grad_norm_(m.parameters(),.1*5); opt.step()
        opt.zero_grad(); sch.step(); run=.98*run+.02*o.loss.item() if s else o.loss.item(); d=min(.998,(s+1)/(s+10))
        with torch.no_grad():
            for a,b in zip(ema.state_dict().values(),m.state_dict().values()): a.lerp_(b,1-d) if a.dtype.is_floating_point else a.copy_(b)
        if s%50==0: print(s,round(run,2),round(time.time()-t0),flush=True)
        if s%250==249: ema.save_pretrained(OUT)
    ema.save_pretrained(OUT); print('done',flush=True)
