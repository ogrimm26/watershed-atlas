# wp.py in.html out.png [boxes.json]: draws one page, and lists where each element with an id ended up
import sys,json,logging;logging.disable(50)
import weasyprint,pypdfium2 as p
from PIL import Image,ImageChops
d=weasyprint.HTML(sys.argv[1]).render()
if len(sys.argv)>3:
    out={}
    def walk(b):
        e=getattr(b,'element',None)
        if e is not None and hasattr(e,'get') and e.get('id') and e.get('id') not in out and b.width!='auto': out[e.get('id')]=[round(float(v),1) for v in (b.border_box_x(),b.border_box_y(),b.border_width(),b.border_height())]
        for c in getattr(b,'children',[]) or []: walk(c)
    walk(d.pages[0]._page_box);json.dump(out,open(sys.argv[3],'w'))
if sys.argv[2]!='-':
    im=p.PdfDocument(d.write_pdf())[0].render(scale=4/3).to_pil().convert('RGB')
    if im.height>1500:
        bg=Image.new('RGB',im.size,im.getpixel((2,im.height-3)));b=ImageChops.difference(im,bg).point(lambda v:255 if v>24 else 0).getbbox();im=im.crop((0,0,im.width,min(im.height,(b[3] if b else 100)+16)))
    im.save(sys.argv[2])
