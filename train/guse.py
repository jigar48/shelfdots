# picks the grouping limit on the open photos, with the marked boxes
import sys,json,numpy as np,torch
from PIL import Image
from deval import load
def crops(im,bs,Z=96):
    out=[]
    for x,y,w,h in bs:
        s=Z/max(w,h); cw,ch=max(1,round(w*s)),max(1,round(h*s)); a=Image.new('RGB',(Z,Z),(114,)*3); a.paste(im.resize((cw,ch),Image.BICUBIC,box=(x,y,x+w,y+h)),((Z-cw)//2,(Z-ch)//2)); out.append(np.asarray(a))
    return torch.from_numpy(np.stack(out)).permute(0,3,1,2).float()/255
def hier(S,lim):
    n=len(S); S=S.copy(); np.fill_diagonal(S,-9); sz=np.ones(n); of=np.arange(n); live=np.ones(n,bool)
    while True:
        k=np.argmax(S); a,b=divmod(k,n)
        if S[a,b]<lim: break
        a,b=min(a,b),max(a,b); r=(S[a]*sz[a]+S[b]*sz[b])/(sz[a]+sz[b]); S[a]=r; S[:,a]=r; S[a,a]=-9; S[b]=-9; S[:,b]=-9; sz[a]+=sz[b]; live[b]=False; S[a,~live]=-9; S[~live,a]=-9; of[of==b]=a
    return of
def wrong(of,y):
    A,B=np.unique(of),np.unique(y); T=np.array([[((of==a)&(y==b)).sum() for b in B] for a in A]); good=0; ok=np.zeros(len(y),bool)
    for k in np.argsort(-T,axis=None,kind='stable'):
        a,b=divmod(k,len(B))
        if T[a,b]<=0: continue
        ok|=(of==A[a])&(y==B[b]); T[a]=-1; T[:,b]=-1
    return ~ok
def data(s,f):
    A,P=load(s); R=[]
    for i,a in A.items():
        if len(a['items'])<2: continue
        im=Image.open(f'/home/user/shelfcount/bench/{s}/photos/{i}.jpg').convert('RGB'); R.append((i,f(crops(im,[t[:4] for t in a['items']])),np.array([t[4] for t in a['items']])))
    return R
def sweep(R,L,show=True):
    best=None
    for l in L:
        w=g=t=0
        for i,S,y in R: of=hier(S,l); w+=wrong(of,y).sum(); g+=len(set(of)); t+=len(set(y))
        if show: print('%.2f wrong %d groups %d true %d'%(l,w,g,t))
        if best is None or w<best[0]: best=(int(w),l)
    return best
if __name__=='__main__':
    from look import Net
    m=Net(); m.load_state_dict(torch.load(sys.argv[1])) if len(sys.argv)>1 and sys.argv[1]!='raw' else None; m.eval()
    def f(x):
        with torch.inference_mode(): e=m(x) if sys.argv[1]!='raw' else torch.nn.functional.normalize(m.b((x-m.m)/m.v),dim=-1)
        return (e@e.T).numpy().astype(float)
    R=data('build',f); n=sum(len(y) for _,_,y in R); print('items',n); b=sweep(R,np.arange(.3,.95,.05)); print('best',b)
    C=data('check',f); print('check',sum(len(y) for _,_,y in C),sweep(C,[b[1]],False))
