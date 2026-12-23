# Mağaza görselleri: gerçek oyun ekranı + başlık. Kullanım: python3 art/store.py  (girdi: /tmp/w/s_{tr,en}_N.png)
import numpy as np, cv2, os
from PIL import Image, ImageDraw, ImageFont, ImageFilter
W='/tmp/w/'; F=W+'orbit-display.ttf'
T={'tr':{1:'Patlat, düşür,\nkombo yap!',2:'Dev bekçileri\nalt et!',3:'Yıldızları\nkurtar!',4:'100 yepyeni\nbölüm!',5:'Kara deliğin\nkenarında!',6:'Tarzını seç!',7:'Yörüngeye\nhoş geldin!',8:'Zincirleme\nşimşekler!'},
   'en':{1:'Pop, drop\n& combo!',2:'Defeat giant\nguardians!',3:'Free the\nstars!',4:'100 brand-new\nlevels!',5:'Play at the edge\nof a black hole!',6:'Pick your\nstyle!',7:'Welcome\nto orbit!',8:'Chain\nlightning!'}}
BG={1:3,2:1,3:1,4:2,5:5,6:0,7:0,8:4}; ORDER=[1,2,8,3,5,4,6,7]
def headline(size,txt,w,maxh):
    fs=int(w*.135); 
    while True:
        f=ImageFont.truetype(F,fs); st=int(fs*.13); ls=txt.split('\n'); lh=int(fs*1.06); tw=max(f.getlength(l) for l in ls)+st*2
        if tw<=w*.92 and lh*len(ls)<=maxh: break
        fs-=2
    h=lh*len(ls)+st*2+20; L=Image.new('RGBA',(w,h+30),(0,0,0,0)); d=ImageDraw.Draw(L)
    for dy,c in((int(fs*.10),(24,6,84,255)),(0,(36,12,112,255))):
        for i,l in enumerate(ls): d.text((w/2,st+i*lh+dy),l,font=f,anchor='mt',fill=c,stroke_width=st,stroke_fill=c)
    m=Image.new('L',L.size,0); dm=ImageDraw.Draw(m)
    for i,l in enumerate(ls): dm.text((w/2,st+i*lh),l,font=f,anchor='mt',fill=255)
    g=np.zeros((L.size[1],w,3),np.uint8)
    for i in range(len(ls)):
        a=st+i*lh; t=np.linspace(0,1,lh)[:,None,None]; g[a:a+lh]=(np.array([255,255,255])*(1-t)+np.array([255,206,40])*t if i==len(ls)-1 else np.array([255,255,255])*(1-t)+np.array([190,226,255])*t)[:min(lh,g.shape[0]-a)]
    L.paste(Image.fromarray(g),(0,0),m); return L
def make(lang,n,w,h,out):
    bg=Image.open(W+f'full{BG[n]}.png').convert('RGB'); k=max(w/bg.width,h/bg.height); bg=bg.resize((int(bg.width*k)+1,int(bg.height*k)+1),Image.LANCZOS).crop((0,0,w,h)).filter(ImageFilter.GaussianBlur(w*.012))
    a=np.asarray(bg).astype(np.float32); y=np.linspace(0,1,h)[:,None,None]; a=a*.72+np.array([70,34,170])*.42*(1-y)+8; C=Image.fromarray(a.clip(0,255).astype(np.uint8))
    top=int(h*.058); H=headline(None,T[lang][n],w,int(h*.135)); s=Image.open(W+f's_{lang}_{n}.png').convert('RGB'); cut=int(s.height*.052); s=s.crop((0,cut,s.width,s.height-int(s.height*.012)))
    y0=int(h*.215); sh=h-y0-int(h*.03); sw=int(s.width*sh/s.height)
    if sw>w*.86: sw=int(w*.86); sh=int(s.height*sw/s.width)
    s=s.resize((sw,sh),Image.LANCZOS); r=int(sw*.085); b=int(w*.012); x0=(w-sw)//2
    def rr(W_,H_,R): m=Image.new('L',(W_*2,H_*2),0); ImageDraw.Draw(m).rounded_rectangle((0,0,W_*2-1,H_*2-1),R*2,fill=255); return m.resize((W_,H_),Image.LANCZOS)
    sd=Image.new('L',(w//4,h//4),0); ImageDraw.Draw(sd).rounded_rectangle((x0//4,(y0+h*.012)//4,(x0+sw)//4,(y0+sh+h*.012)//4),r//4,fill=190); sd=sd.filter(ImageFilter.GaussianBlur(w*.009)).resize((w,h)); C.paste((10,2,46),(0,0),sd)
    fr=np.linspace(0,1,sh+2*b)[:,None,None]; fr=(np.array([196,180,255])*(1-fr)+np.array([94,66,214])*fr); C.paste(Image.fromarray(np.broadcast_to(fr,(sh+2*b,sw+2*b,3)).astype(np.uint8)),(x0-b,y0-b),rr(sw+2*b,sh+2*b,r+b)); C.paste(s,(x0,y0),rr(sw,sh,r))
    C.paste(H,(0,top+int((h*.135-H.height)/2)),H); os.makedirs(os.path.dirname(out),exist_ok=True); C.save(out,quality=93)
    return C
if __name__=='__main__':
    for lang in T:
        for i,n in enumerate(ORDER):
            make(lang,n,1206,2622,f'store-assets/v2/{lang}/ios-{i+1}.jpg'); make(lang,n,1200,2400,f'store-assets/v2/{lang}/play-{i+1}.jpg')
