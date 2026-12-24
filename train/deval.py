import json,numpy as np,sys,os
R='/home/user/shelfcount/bench'
def load(s): return json.load(open(f'{R}/{s}/answers.json')),{p['id']:p for p in json.load(open(f'{R}/{s}/photos.json'))}
def ioum(a,b):
    x0=np.maximum(a[:,None,0],b[None,:,0]);y0=np.maximum(a[:,None,1],b[None,:,1]);x1=np.minimum(a[:,None,2],b[None,:,2]);y1=np.minimum(a[:,None,3],b[None,:,3]); i=(x1-x0).clip(0)*(y1-y0).clip(0); A=lambda z:(z[:,2]-z[:,0])*(z[:,3]-z[:,1]); return i/(A(a)[:,None]+A(b)[None]-i+1e-9)
def inout(b,out):
    if not len(out) or not len(b): return np.zeros(len(b),bool)
    o=np.array([[x,y,x+w,y+h] for x,y,w,h in out],float); x0=np.maximum(b[:,None,0],o[None,:,0]);y0=np.maximum(b[:,None,1],o[None,:,1]);x1=np.minimum(b[:,None,2],o[None,:,2]);y1=np.minimum(b[:,None,3],o[None,:,3]); return ((x1-x0).clip(0)*(y1-y0).clip(0)>.5*((b[:,2]-b[:,0])*(b[:,3]-b[:,1]))[:,None]).any(1)
def match(b,ans):
    t=np.array([[x,y,x+w,y+h] for x,y,w,h,_ in ans['items']],float).reshape(-1,4); t=t[~inout(t,ans['out'])]; b=b[~inout(b,ans['out'])]
    if not len(b) or not len(t): return 0,len(b),len(t)
    m=ioum(b,t); f=0; idx=np.dstack(np.unravel_index(np.argsort(-m,axis=None),m.shape))[0]; ub=set();ut=set()
    for i,j in idx:
        if m[i,j]<.4: break
        if i in ub or j in ut: continue
        ub.add(i);ut.add(j);f+=1
    return f,len(b),len(t)
def ev(get,s,thr,detail=False):
    A,P=load(s); r={i:match(get(i,thr),a) for i,a in A.items()}; v=np.array(list(r.values())); f,n,t=v.sum(0); e=np.abs(v[:,1]-v[:,2]); out=dict(found=int(f),items=int(t),missed=int(t-f),invented=int(n-f),f1=round(2*f/(n+t),3),cerr=round(e.mean(),1),exact=int((e==0).sum()),n=len(v)); 
    return (out,r,P) if detail else out
def raw(name):
    def g(i,thr):
        d=np.load(f'det/{name}/{i}.npz'); return d['b'][d['s']>=thr]
    return g
if __name__=='__main__':
    for n in sys.argv[1:]:
        best=max((ev(raw(n),'build',t)['f1'],t) for t in np.arange(.04,.8,.02)); print(n,'thr %.2f'%best[1],'build',ev(raw(n),'build',best[1]),'check',ev(raw(n),'check',best[1]))
