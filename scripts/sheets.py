import json,os
from PIL import Image,ImageDraw,ImageFont
L=json.load(open('probe/list.json'));W,H,C,R=180,251,8,6
try: f=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',15)
except: f=ImageFont.load_default()
os.makedirs('probe/sheets',exist_ok=True)
for s in range(0,len(L),C*R):
    im=Image.new('RGB',(C*W,R*(H+22)),'white');d=ImageDraw.Draw(im)
    for k,(pid,no,n) in enumerate(L[s:s+C*R]):
        x,y=(k%C)*W,(k//C)*(H+22)
        p=f'probe/img/{pid}.jpg'
        if os.path.exists(p):
            try: im.paste(Image.open(p).convert('RGB').resize((W-6,H-6)),(x+3,y+3))
            except Exception: pass
        d.text((x+4,y+H-2),no,fill='black',font=f)
    im.save(f'probe/sheets/s{s//(C*R):02d}.jpg',quality=80)
print('sheets',(len(L)+C*R-1)//(C*R),'imgs',len(os.listdir('probe/img')))
