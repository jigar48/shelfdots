# ready-made finders on the open photos (build + check), for the comparison. Saves all boxes with their score.
import torch,sys,glob,os,numpy as np,time
from PIL import Image
from torchvision.ops import nms
torch.set_num_threads(int(os.environ.get('T','2'))); name=sys.argv[1]; os.makedirs(f'det/{name}',exist_ok=True)
fs=[f for s in('build','check') for f in sorted(glob.glob(f'/home/user/shelfcount/bench/{s}/photos/*.jpg'))]
if name.startswith('dfine'):
    from transformers import AutoModelForObjectDetection as M
    m=M.from_pretrained({'dfine_coco':'ustc-community/dfine-small-coco','dfine_o365':'ustc-community/dfine-small-obj365'}[name]).eval(); Z=640
    names=m.config.id2label; skip=[i for i,n in names.items() if n.lower() in ('person','chair','couch','bench','dining table','refrigerator','car','tv','cabinet/shelf','desk','lamp','sneakers','other shoes','hat','glasses','picture/frame','street lights')]
    def run(im):
        s=Z/max(im.size); a=Image.new('RGB',(Z,Z),(114,)*3); a.paste(im.resize((round(im.width*s),round(im.height*s)),Image.BILINEAR)); o=m(torch.from_numpy(np.asarray(a)).permute(2,0,1)[None].float()/255); p=o.logits.sigmoid()[0]; p[:,skip]=0; b=o.pred_boxes[0]*Z/s; return b,p.amax(-1)
else:
    from transformers import AutoProcessor,Owlv2ForObjectDetection as M
    n='google/owlv2-base-patch16-ensemble'; pr=AutoProcessor.from_pretrained(n); m=M.from_pretrained(n).eval()
    q=pr(text=[['a product on a shelf','a bottle','a box','a jar','a can','a package','a bag','a cup','a book']],return_tensors='pt')
    def run(im):
        x=pr(images=im,return_tensors='pt'); o=m(pixel_values=x.pixel_values,**q); Z=max(im.size); return o.pred_boxes[0]*Z,o.logits[0].sigmoid().amax(-1)
T=[]
for f in fs:
    im=Image.open(f).convert('RGB'); t=time.time()
    with torch.inference_mode(): b,s=run(im)
    T.append(time.time()-t); b=b.float(); b=torch.stack([b[:,0]-b[:,2]/2,b[:,1]-b[:,3]/2,b[:,0]+b[:,2]/2,b[:,1]+b[:,3]/2],1).clamp(min=0); b[:,[0,2]]=b[:,[0,2]].clamp(max=im.width); b[:,[1,3]]=b[:,[1,3]].clamp(max=im.height); k=s>.02; b,s=b[k],s[k]; k=nms(b,s,.6)
    np.savez(f"det/{name}/{os.path.basename(f)[:-4]}.npz",b=b[k].numpy(),s=s[k].numpy())
print(name,'median s',np.median(T))
