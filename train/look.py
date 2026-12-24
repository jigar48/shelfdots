import torch,numpy as np,timm,random,time,math,os,collections,torch.nn.functional as F
torch.manual_seed(0); d=np.load('crops.npz'); X,Y,P=d['x'],d['y'],d['p']; by=collections.defaultdict(list)
for k,p in enumerate(P): by[p].append(k)
val=[p for p in by if p<200]; tr=[p for p in by if p>=200]; Z=96
class Net(torch.nn.Module):
    def __init__(s):
        super().__init__(); s.b=timm.create_model(os.environ.get('M','mobilenetv4_conv_small.e1200_r224_in1k'),pretrained=True,num_classes=0); s.h=torch.nn.Linear(s.b.num_features if not hasattr(s.b,'head_hidden_size') else s.b.head_hidden_size,128)
        s.register_buffer('m',torch.tensor([.485,.456,.406]).view(1,3,1,1)); s.register_buffer('v',torch.tensor([.229,.224,.225]).view(1,3,1,1))
    def forward(s,x): return F.normalize(s.h(s.b((x-s.m)/s.v)),dim=-1)
def prep(ix,aug):
    x=torch.from_numpy(X[ix]).permute(0,3,1,2).float()/255; n=len(x)
    if not aug: return F.interpolate(x,Z,mode='bilinear',antialias=True)
    out=[]
    for i in range(n):
        s=random.uniform(.85,1); a=random.randint(0,int(112*(1-s))); b=random.randint(0,int(112*(1-s))); t=x[i:i+1,:,a:a+int(112*s),b:b+int(112*s)]
        if random.random()<.35: r=random.randint(24,60); t=F.interpolate(t,r,mode='bilinear',antialias=True)
        t=F.interpolate(t,(Z,Z),mode='bilinear'); t=t*random.uniform(.65,1.35)+random.uniform(-.08,.08); 
        if random.random()<.35: # partly hidden
            w=random.randint(10,40); t=t.clone(); q=random.random(); 
            if q<.5: t[...,:w]=.45
            else: t[:,:,-w:]=.45
        out.append(t)
    return torch.cat(out).clamp(0,1)
def ev(m):
    m.eval(); R=[]
    with torch.inference_mode():
        for p in val[:120]:
            ix=by[p]; e=m(prep(ix,False)); s=(e@e.T).numpy(); y=Y[ix]; iu=np.triu_indices(len(ix),1); R.append((s[iu],(y[:,None]==y[None])[iu]))
    s=np.concatenate([a for a,_ in R]); y=np.concatenate([b for _,b in R]); from sklearn.metrics import average_precision_score as ap,roc_auc_score as au
    b=max(((2*((s>t)&y).sum()/((s>t).sum()+y.sum()),t) for t in np.arange(-.2,1,.02))); m.train(); return 'ap %.3f auc %.3f f1 %.3f@%.2f'%(ap(y,s),au(y,s),*b)
if __name__=='__main__':
    m=Net(); steps=int(os.environ.get('STEPS','1500')); opt=torch.optim.AdamW([dict(params=m.b.parameters(),lr=3e-4),dict(params=m.h.parameters(),lr=1e-3)],weight_decay=.02); sch=torch.optim.lr_scheduler.LambdaLR(opt,lambda s:min(1,(s+1)/50)*.5*(1+math.cos(math.pi*s/steps))+.01)
    print('start',ev(m),flush=True); t0=time.time()
    for s in range(steps):
        ix=[k for p in random.sample(tr,4) for k in random.sample(by[p],min(32,len(by[p])))]; y=torch.from_numpy(Y[ix])
        with torch.autocast('cpu',dtype=torch.bfloat16): e=m(prep(ix,True))
        e=e.float(); l=e@e.T/.08; n=len(ix); eye=torch.eye(n,dtype=torch.bool); l=l.masked_fill(eye,-1e4); pos=(y[:,None]==y[None])&~eye; lp=l-l.logsumexp(1,keepdim=True); k=pos.any(1)
        if not k.any(): continue
        loss=-((lp*pos).sum(1)[k]/pos.sum(1)[k]).mean(); loss.backward(); opt.step(); opt.zero_grad(); sch.step()
        if s%100==99: print(s+1,round(loss.item(),3),ev(m),round(time.time()-t0),flush=True); torch.save(m.state_dict(),'ck/look.pt')
