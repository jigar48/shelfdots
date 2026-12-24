import csv,collections,random,json,os,urllib.request,concurrent.futures as cf
names=dict(r[:2] for r in csv.reader(open('oi/oidv7-class-descriptions.csv')))
bad='Bottle Book Box Toy Food Fruit Vegetable Drink Cup Mug Shelf Bookcase Tin Tableware Glasses Shoe Footwear Bag Clothing Dessert Snack Wine Beer Juice Doll Cosmetics Cabinetry Kitchen Plate Bowl Vase Jug Candy Cake Bread Pastry Baked Handbag Hat Teddy Office Cheese Milk Coffee Tea Seafood Flowerpot Barrel Container Saucer Pumpkin Apple Orange'.split()
B=collections.defaultdict(set)
for r in csv.DictReader(open('oi/validation-annotations-bbox.csv')): B[r['ImageID']].add(names[r['LabelName']])
cand=json.load(open('oi/meta.json')); ok=[i for i,l in B.items() if i not in cand and not any(w in n for n in l for w in bad)]
random.Random(3).shuffle(ok); ok=ok[:420]
def g(i): open(f'neg/{i}.jpg','wb').write(urllib.request.urlopen(f'https://open-images-dataset.s3.amazonaws.com/validation/{i}.jpg',timeout=30).read())
with cf.ThreadPoolExecutor(16) as ex: list(ex.map(g,ok))
print(len(ok))
