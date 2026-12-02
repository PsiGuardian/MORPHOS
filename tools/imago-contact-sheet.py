"""Optional contact sheet generator. Requires Pillow; not part of the JS runtime."""
from PIL import Image, ImageDraw
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'results/imago/samples'
im=Image.new('RGB',(8*160,2*190),'#172729'); d=ImageDraw.Draw(im)
for i,typ in enumerate(['biped','quadruped']):
    for j,az in enumerate(range(0,360,45)):
        x=j*160; y=i*190
        with Image.open(p/f'{typ}-{az}.png') as g:
            assert g.mode=='RGBA' and g.getpixel((0,0))[3]==0
            g.thumbnail((150,150),Image.Resampling.NEAREST); im.paste(g,(x+5,y+5),g)
        d.text((x+10,y+160),f'{typ} {az}°',fill='#dcc98f')
im.save(p/'contact-sheet.png')
