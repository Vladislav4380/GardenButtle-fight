import sys
from PIL import Image,ImageDraw,ImageFont
steps=[('e','1. Режим боя','кнопка «Режим» внизу'),('a','2. Состав отряда','бойцы и синергии'),('b','3. Карточка бойца','«что даст отряду»'),('c','4. Большие форматы','12×12, 24×24 — «стопки»'),('d','5. Турнир','основа + запас')]
w,h,g,top=375,812,40,90
f=ImageFont.truetype('georgiab.ttf',30);s=ImageFont.truetype('georgia.ttf',20)
S=Image.new('RGB',(len(steps)*(w+g)+g,top+h+30),(43,27,14));d=ImageDraw.Draw(S)
for i,(v,t,sub) in enumerate(steps):
    x=g+i*(w+g)
    d.text((x,12),t,fill=(255,226,165),font=f);d.text((x,52),sub,fill=(230,205,160),font=s)
    S.paste(Image.open(sys.argv[1]+'/'+v+'.png').convert('RGB').resize((w,h)),(x,top))
    if i<len(steps)-1: d.text((x+w+6,top+h//2-20),'›',fill=(255,213,107),font=ImageFont.truetype('georgiab.ttf',44))
S.save(sys.argv[2],quality=88)
