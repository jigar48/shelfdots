# fetch a random subset of PL photos (shrunk to 1600 long side)
import json,random,remotezip,io,os,sys,threading
from PIL import Image,ImageOps
d=json.load(open('pl/annotations.json')); os.makedirs('pl/img',exist_ok=True)
ims=[i for i in d['images']]; random.Random(7).shuffle(ims); ims=ims[:int(sys.argv[1])]
u='https://huggingface.co/datasets/shelfwise-by-form/SKUs_on_shelves_PL/resolve/main/SKUs_on_shelves_PL.zip'
def run(part):
    z=remotezip.RemoteZip(u,support_suffix_range=True)
    for i in part:
        p=f"pl/img/{i['id']}.jpg"
        if os.path.exists(p): continue
        for t in range(4):
            try:
                im=Image.open(io.BytesIO(z.read(i['file_name']))).convert('RGB')
                assert im.size==(i['width'],i['height']),(im.size,i)
                im.thumbnail((1600,1600),Image.LANCZOS); im.save(p+'.t','JPEG',quality=88); os.rename(p+'.t',p); break
            except AssertionError as e: print('size',e); break
            except Exception as e:
                if t==3: print('fail',i['id'],repr(e)[:100])
                try: z=remotezip.RemoteZip(u)
                except Exception: pass
N=12; T=[threading.Thread(target=run,args=(ims[k::N],)) for k in range(N)]
[t.start() for t in T]; [t.join() for t in T]; print('done',len(os.listdir('pl/img')))
