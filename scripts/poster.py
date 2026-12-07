from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import subprocess
p=Path('public/assets')
im=Image.open(p/'relief.png')
im.save(p/'relief.webp',quality=89,method=6)
im.thumbnail((665,605))
bg=Image.new('RGB',(1200,630),'#101b1d')
bg.paste(im,(525,(630-im.height)//2),im)
d=ImageDraw.Draw(bg)
font=lambda s:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',s)
d.text((52,72),'ХАРКІВСЬКА ОО ТЧХУ',font=font(20),fill='#85d8b7')
d.multiline_text((48,186),'Хроніка\nосені.',font=font(90),spacing=-14,fill='#e4efec')
d.text((53,501),'Вересень — листопад 2026',font=font(28),fill='#b9c9c8')
bg.save(p/'social.jpg',quality=90)
for size in [192,512]:
    subprocess.run(['inkscape','public/mark.svg','--export-width',str(size),'--export-filename',f'public/icon{size}.png'],check=True)
