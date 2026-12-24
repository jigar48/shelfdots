import json,random,os,collections,pickle
from PIL import Image,ImageDraw
d=json.load(open('pl/annotations.json')); have={int(f[:-4]) for f in os.listdir('pl/img') if f.endswith('.jpg')}
A=collections.defaultdict(list)
for a in d['annotations']:
    if a['image_id'] in have: A[a['image_id']].append((a['bbox'],a['category_id']))
I={i['id']:i for i in d['images'] if i['id'] in have}
na={c['id']:c['name'] for c in d['categories'] if c['supercategory']=='N/A'}; print(na)
pickle.dump((I,dict(A),na),open('pl/sub.pkl','wb'))
ids=random.Random(1).sample(sorted(I),12); S=Image.new('RGB',(2000,1560))
for k,i in enumerate(ids):
    im=Image.open(f'pl/img/{i}.jpg'); s=im.width/I[i]['width']; dr=ImageDraw.Draw(im)
    for (x,y,w,h),c in A[i]: dr.rectangle([x*s,y*s,(x+w)*s,(y+h)*s],outline='yellow' if c in na else 'lime',width=5)
    im.thumbnail((330,775)); S.paste(im,((k%6)*333,(k//6)*780))
S.save('plview.jpg')
