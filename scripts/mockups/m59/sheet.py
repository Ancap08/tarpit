import sys
from PIL import Image, ImageDraw, ImageFont
out, cols, w = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
files = sys.argv[4:]
font = ImageFont.truetype("/System/Library/Fonts/Supplemental/Arial Bold.ttf", 22)
ims=[]
for f in files:
    im=Image.open(f).convert("RGBA"); h=int(im.height*w/im.width); im=im.resize((w,h))
    bg=Image.new("RGBA",(w,h+34),(40,44,52,255)); bg.alpha_composite(im,(0,34))
    ImageDraw.Draw(bg).text((6,5),f.split('/')[-1],font=font,fill="white"); ims.append(bg)
rows=(len(ims)+cols-1)//cols; H=max(i.height for i in ims)
sheet=Image.new("RGB",(cols*w,rows*H),(20,20,20))
for k,i in enumerate(ims): sheet.paste(i,((k%cols)*w,(k//cols)*H),i)
sheet.save(out)
