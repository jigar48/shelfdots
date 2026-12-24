import numpy as np,sys,itertools
from deval import *
from functools import lru_cache
def nms(b,s,t,ins):
    o=np.argsort(-s,kind='stable'); b=b[o]; s=s[o]; ar=(b[:,2]-b[:,0])*(b[:,3]-b[:,1]); keep=[]
    for i in range(len(b)):
        if keep:
            k=b[keep]; I=(np.minimum(k[:,2],b[i,2])-np.maximum(k[:,0],b[i,0])).clip(0)*(np.minimum(k[:,3],b[i,3])-np.maximum(k[:,1],b[i,1])).clip(0)
            if (I/(ar[keep]+ar[i]-I)>=t).any() or (I>=ins*np.minimum(ar[keep],ar[i])).any(): continue
        keep.append(i)
    return b[keep]
def pipe(name,same=.6,ins=.85,close=34,w1=.9,minn=6,force=None):
    @lru_cache(None)
    def d(i): return np.load(f'det/{name}/{i}.npy')
    P={}
    for s in('build','check'): P.update(load(s)[1])
    def g(i,thr):
        a=d(i); L=max(P[i]['w'],P[i]['h']); f=a[a[:,5]==1]; k=f[f[:,4]>=thr]; b=nms(k[:,:4],k[:,4],same,ins); z=np.median(np.minimum(b[:,2]-b[:,0],b[:,3]-b[:,1]))*640/L if len(b) else 999
        n=force or (1 if len(b)<minn or z>close else 3 if z<close/2 else 2)
        if n==1 or not (a[:,5]==n).any(): return b
        h=a[(a[:,5]==n)&(a[:,6]==0)]; q=np.concatenate([np.c_[f[:,:4],f[:,4]*w1],h[:,:5]]); q=q[q[:,4]>=thr]; return nms(q[:,:4],q[:,4],same,ins)
    return g
if __name__=='__main__':
    n=sys.argv[1]
    for fo in map(int,sys.argv[2]):
        g=pipe(n,force=fo); r=[(ev(g,'build',t),round(t,2)) for t in np.arange(.2,.75,.05)]; b=max(r,key=lambda x:x[0]['f1']); print(n,'level',fo,b, 'check',ev(g,'check',b[1]) if len(sys.argv)>3 else '')
