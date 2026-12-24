# Computer-made shelves for teaching only: real cut-outs placed in rows and stacks, with paper signs, price tags and empty places that are NOT items.
import pickle,random,os,sys,glob,math
from PIL import Image,ImageDraw,ImageFont,ImageFilter,ImageEnhance
I,A,na=pickle.load(open('pl/sub.pkl','rb')); ids=sorted(I); random.Random(5).shuffle(ids); ids=ids[200:]; rng=random.Random(77); N=int(sys.argv[1]); os.makedirs('syn',exist_ok=True); neg=glob.glob('neg/*.jpg')
WORDS='SALE OFFER 3 FOR 2 NEW FRESH PRICE EACH ONLY TODAY BEST BUY SPECIAL 1.99 4.50 $5 €3 £2 99 25 100 80 LOCAL ORGANIC HOT DEAL PER KG'.split()
def cut():
    while True:
        i=rng.choice(ids); L=[a[0] for a in A[i] if a[1] not in na]
        if not L: continue
        im=Image.open(f'pl/img/{i}.jpg'); s=im.width/I[i]['width']; out=[]
        for x,y,w,h in rng.sample(L,min(len(L),14)):
            if min(w,h)*s<45 or x<3 or y<3 or (x+w)*s>im.width-3 or (y+h)*s>im.height-3: continue
            out.append(im.crop((int(x*s),int(y*s),int((x+w)*s),int((y+h)*s))))
        if out: return out
def sign(w,h):
    c=rng.choice([(255,255,255),(250,250,240),(255,235,60),(230,40,40),(200,215,240),(240,240,240)]); im=Image.new('RGB',(w,h),c); d=ImageDraw.Draw(im); y=h*.08; ink=rng.choice([(20,20,20),(30,40,120),(200,20,20)]) if sum(c)>450 else (255,255,255)
    while y<h*.8:
        z=int(rng.uniform(.18,.42)*h); t=' '.join(rng.sample(WORDS,rng.randint(1,2))); d.text((w*.06,y),t,fill=ink,font=ImageFont.load_default(size=max(8,z))); y+=z*1.1
    return im.rotate(rng.uniform(-3,3),expand=False,fillcolor=c)
def back(W,H):
    if rng.random()<.35: im=Image.open(rng.choice(neg)).convert('RGB').resize((W,H)).filter(ImageFilter.GaussianBlur(rng.uniform(4,14))); return ImageEnhance.Brightness(im).enhance(rng.uniform(.2,.8))
    c=rng.choice([(235,235,232),(60,50,45),(150,115,80),(30,30,34),(200,205,210),(110,75,50)]); im=Image.new('RGB',(W,H),c); d=ImageDraw.Draw(im)
    for _ in range(rng.randint(0,60)): # stains and marks
        x,y,r=rng.randint(0,W),rng.randint(0,H),rng.randint(2,40); k=rng.uniform(.6,1.2); d.ellipse([x,y,x+r,y+r*rng.uniform(.3,2)],fill=tuple(min(255,int(v*k)) for v in c))
    return im.filter(ImageFilter.GaussianBlur(rng.uniform(.5,5)))
out=[]
for n in range(N):
    W,H=rng.choice([(1000,750),(750,1000),(1000,1000)]); im=back(W,H); B=[]; rows=rng.randint(1,5); pool=[c for _ in range(3) for c in cut()]; empty=rng.random()<.1; sc=rng.choice([(235,235,235),(120,85,55),(40,40,45),(190,195,200)]); y=0
    for r in range(rows):
        rh=H/rows; y0=int(r*rh); by=int((r+1)*rh-rng.uniform(.06,.12)*rh); d=ImageDraw.Draw(im); d.rectangle([0,by,W,int((r+1)*rh)],fill=tuple(int(v*rng.uniform(.85,1.05)) if v<240 else v for v in sc)); d.rectangle([0,y0,W,y0+int(rh*.05)],fill=tuple(v//3 for v in sc))
        x=rng.uniform(-40,30)
        while x<W and not empty:
            if rng.random()<.1: x+=rng.uniform(.05,.25)*W; continue
            c=rng.choice(pool); st=rng.choice([1,1,2,2,3,3,4,5]) if c.width>c.height*.75 else rng.choice([1,1,1,2]); room=(by-y0)*rng.uniform(.6,.95); k=min(room/(c.height*st),W*.4/c.width); t=c.resize((max(12,int(c.width*k)),max(9,int(c.height*k))),Image.BICUBIC)
            if t.height<14: x+=20; continue
            for _ in range(rng.randint(1,6)):
                if x>W: break
                for q in range(st):
                    X=int(x+rng.uniform(-.03,.03)*t.width); Y=by-(q+1)*t.height+rng.randint(0,2); u=ImageEnhance.Brightness(t).enhance(rng.uniform(.8,1.1)); im.paste(u,(X,Y)); x0,x1=max(0,X),min(W,X+t.width)
                    if (x1-x0)>.33*t.width: B.append([x0,max(0,Y),x1,min(H,Y+t.height)])
                x+=t.width*rng.uniform(.98,1.12)
        for _ in range(rng.randint(0,5)): w=rng.randint(40,110); im.paste(sign(w,max(14,int((r+1)*rh)-by-2)),(rng.randint(0,W),by+1))
    for _ in range(rng.choice([0,1,1,2,3,4])): # paper signs, some in front of items
        w=rng.randint(70,240); h=int(w*rng.uniform(.5,1.4)); X,Y=rng.randint(0,W-w),rng.randint(0,max(1,H-h)); im.paste(sign(w,h),(X,Y)); K=[]
        for b in B:
            i=max(0,min(b[2],X+w)-max(b[0],X))*max(0,min(b[3],Y+h)-max(b[1],Y)); a=(b[2]-b[0])*(b[3]-b[1])
            if i<.6*a: K.append(b)
        B=K
    if rng.random()<.5: im=im.rotate(0).transform((W,H),Image.AFFINE,(1,sh:=rng.uniform(-.06,.06),-sh*H/2,0,1,0),Image.BICUBIC); B=[[b[0]-sh*((b[1]+b[3])/2-H/2),b[1],b[2]-sh*((b[1]+b[3])/2-H/2),b[3]] for b in B]
    p=f'syn/{n}.jpg'; im.save(p,quality=88); out.append((p,[[b[0],b[1],b[2]-b[0],b[3]-b[1]] for b in B],1))
pickle.dump(out,open('syn.pkl','wb')); print(len(out),sum(len(o[1]) for o in out))
S=Image.new('RGB',(1500,1000))
for k in range(6):
    t=Image.open(out[k][0]); d=ImageDraw.Draw(t); [d.rectangle([b[0],b[1],b[0]+b[2],b[1]+b[3]],outline='lime',width=3) for b in out[k][1]]; t.thumbnail((495,495)); S.paste(t,((k%3)*500,(k//3)*500))
S.save('viz.jpg')
