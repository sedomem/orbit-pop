# Uygulama simgesi, uyarlanır simge katmanları ve açılış ekranı. Girdi: orbs.c'nin 1000 px çıktıları (hi_*.rgba) ve sahne 0.
import numpy as np, cv2, os
from PIL import Image
W='/tmp/w/'; S=2048
def orb(n,d):
    o=np.fromfile(W+f'raw/hi_{n}.rgba',np.uint8).reshape(1000,1000,4)[...,[0,1,2,3]].astype(np.float32)/255
    ys,xs=np.where(o[...,3]>.5); o=o[ys.min():ys.max()+1,xs.min():xs.max()+1]; return cv2.resize(o,(d,d),interpolation=cv2.INTER_AREA if d<o.shape[0] else cv2.INTER_LANCZOS4).clip(0,1)
def over(C,rgb,a):
    a=a[...,None]; A=a+C[...,3:]*(1-a); C[...,:3]=(rgb*a+C[...,:3]*C[...,3:]*(1-a))/np.maximum(A,1e-6); C[...,3:]=A
def put(C,o,cx,cy):
    d=o.shape[0]; x,y=int(cx-d/2),int(cy-d/2); v=C[y:y+d,x:x+d]; over(v,o[...,:3],o[...,3])
yy,xx=np.mgrid[0:S,0:S].astype(np.float32)
def mark(scale,cx=S/2,cy=S/2):
    """Halkalı gezegen; saydam zemin"""
    C=np.zeros((S,S,4),np.float32); R=610*scale; a=-.42; ca,sa=np.cos(a),np.sin(a)
    X=(xx-cx)*ca+(yy-cy)*sa; Y=-(xx-cx)*sa+(yy-cy)*ca
    RX,RY=R*1.42,R*.46; tw=R*.105
    # Eğik simidin (torus) gerçek yüzeyi: halka düzleminde ışık izleme yerine elips üzerinde boru normali
    ang=np.arctan2(Y/RY,X/RX)
    for _ in range(4):
        ex,ey=RX*np.cos(ang),RY*np.sin(ang); dx,dy=-RX*np.sin(ang),RY*np.cos(ang)
        f=(X-ex)*dx+(Y-ey)*dy; g=-(dx*dx+dy*dy)-(X-ex)*RX*np.cos(ang)-(Y-ey)*RY*np.sin(ang); ang=ang-np.clip(f/np.where(abs(g)<1,1,g),-.3,.3)
    ex,ey=RX*np.cos(ang),RY*np.sin(ang); px,py=X-ex,Y-ey; d=np.hypot(px,py); w=tw*(1+.20*np.sin(ang))
    m=np.clip((w-d)/2.0+.5,0,1); q=np.clip(d/w,0,1); nz=np.sqrt(1-q*q); nx=px/np.maximum(d,1e-3)*q; ny=py/np.maximum(d,1e-3)*q
    NX=nx*ca-ny*sa; NY=nx*sa+ny*ca
    df=np.clip(NX*-.42+NY*-.68+nz*.6,0,1)[...,None]; ry=2*nz*NY; 
    gold=np.array([.50,.17,.02])*(1-df)+np.array([1,.78,.18])*df
    env=np.clip(1-abs(-ry-.62)/.24,0,1)[...,None]**1.4; low=np.clip(1-abs(ry-.80)/.18,0,1)[...,None]
    ring=np.clip(gold*1.08+env*np.array([1,.97,.75])*.95+low*np.array([1,.5,.12])*.55,0,1)
    front=np.clip(Y/3+.5,0,1); pl=np.hypot(xx-cx,yy-cy)
    over(C,ring,m*(1-front))
    o=orb('cyan',int(2*R)); put(C,o,cx,cy)
    # halkanın gezegene düşen gölgesi
    sh=np.clip((w*1.5-np.hypot(px+tw*.1,py-tw*.75))/(tw*.9),0,1)*front*(pl<R-2); C[...,:3]*=(1-.55*cv2.GaussianBlur(sh,(0,0),tw*.16))[...,None]
    over(C,ring,m*front)
    for t,n,r in((.62,'ruby',.36),(2.92,'emerald',.27),(-.62,"amber",.19)):
        ux,uy=RX*np.cos(t),RY*np.sin(t); x,y=cx+ux*ca-uy*sa,cy+ux*sa+uy*ca
        dk=np.clip(1-(np.hypot(xx-x-R*.02,yy-y-R*.05)-R*r*.9)/(R*.16),0,1)**2*.6; C[...,:3]*=(1-dk*C[...,3])[...,None]
        put(C,orb(n,int(2*R*r)),x,y)
    return C
bg=np.array(Image.open(W+'full0.png').convert('RGB')).astype(np.float32)/255
def sky():
    r=np.hypot(xx-S/2,yy-S*.46)/S; k=np.clip(r/.72,0,1)[...,None]**.9
    c=np.array([.62,.36,1.0])*(1-k)+np.array([.13,.03,.42])*k
    n=cv2.resize(bg[60:900,100:940],(S,S),interpolation=cv2.INTER_CUBIC); n=cv2.GaussianBlur(n,(0,0),60)
    c=c*.84+n*.22
    rays=(np.sin(np.arctan2(yy-S*.46,xx-S/2)*14)*.5+.5)**2; c+=(rays*np.clip(.75-r,0,1)*.10)[...,None]
    g=np.random.default_rng(4)
    for i in range(70):
        x,y=g.random(2)*S; q=g.random()**3*7+1.5; c+=np.exp(-((xx-x)**2+(yy-y)**2)/(2*q*q))[...,None]*(.5+.5*g.random())
    return np.clip(c,0,1)
def save(a,p,n):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)); im=im.resize((n,n),Image.LANCZOS); os.makedirs(os.path.dirname(p),exist_ok=True); im.save(p); return im
B=sky(); M=mark(1.0); halo=cv2.GaussianBlur(cv2.resize(M[...,3],(512,512)),(0,0),26); halo=cv2.resize(halo,(S,S))
base=np.clip(B+halo[...,None]*np.array([.20,.30,.55])*.55,0,1); sh=np.roll(cv2.resize(cv2.GaussianBlur(cv2.resize(M[...,3],(512,512)),(0,0),9),(S,S)),60,0)
base*=(1-.38*sh)[...,None]; icon=base*(1-M[...,3:])+M[...,:3]*M[...,3:]
im=save(icon,'store-assets/logo/icon-1024.png',1024)
I='ios/App/App/Assets.xcassets/'; im.save(I+'AppIcon.appiconset/AppIcon-512@2x.png'); im.save('public/store-icon-1024x1024.png')
def sm(n,p): im.resize((n,n),Image.LANCZOS).save(p)
sm(512,'store-assets/logo/icon-512.png'); sm(512,'public/pwa-512x512.png'); sm(192,'public/pwa-192x192.png'); sm(180,'public/apple-touch-icon.png'); sm(64,'public/favicon.png')
F=mark(.60); fg=Image.fromarray((F.clip(0,1)*255).astype(np.uint8)); bgi=Image.fromarray((B*255).astype(np.uint8))
full=B*(1-F[...,3:])+F[...,:3]*F[...,3:]; Image.fromarray((full*255).astype(np.uint8)).resize((512,512),Image.LANCZOS).save('public/pwa-maskable-512x512.png')
fg.resize((432,432),Image.LANCZOS).save('store-assets/logo/adaptive-foreground-432.png'); bgi.resize((432,432),Image.LANCZOS).save('store-assets/logo/adaptive-background-432.png')
A='android/app/src/main/res/'
from PIL import ImageDraw
def rnd(n,r):
    m=Image.new('L',(n*4,n*4),0); ImageDraw.Draw(m).rounded_rectangle((0,0,n*4-1,n*4-1),r*n*4,fill=255); m=m.resize((n,n),Image.LANCZOS); q=im.resize((n,n),Image.LANCZOS).convert('RGBA'); q.putalpha(m); return q
for k,n in dict(mdpi=48,hdpi=72,xhdpi=96,xxhdpi=144,xxxhdpi=192).items():
    d=A+f'mipmap-{k}/'; rnd(n,.2).save(d+'ic_launcher.png'); rnd(n,.5).save(d+'ic_launcher_round.png'); f=n*108//48
    fg.resize((f,f),Image.LANCZOS).save(d+'ic_launcher_foreground.png'); bgi.resize((f,f),Image.LANCZOS).save(d+'ic_launcher_background.png')
# Açılış: başlık ekranının zemin rengi + logo
logo=Image.open(W+'logo.png')
def splash(w,h,p):
    y=np.linspace(0,1,h,dtype=np.float32)[:,None,None]; x=np.linspace(-1,1,w,dtype=np.float32)[None,:,None]
    r=np.sqrt((x*w/max(w,h))**2+((y*2-1)*h/max(w,h))**2); c=np.array([.30,.14,.72])*np.clip(1-r*1.1,0,1)+np.array([.043,.024,.188])*np.clip(r*1.1,0,1)
    s=Image.fromarray((np.broadcast_to(c,(h,w,3))*255).astype(np.uint8)); k=min(w,h)*.40/logo.width if w==h else min(w,h)*.62/logo.width
    l=logo.resize((int(logo.width*k),int(logo.height*k)),Image.LANCZOS); s.paste(l,((w-l.width)//2,(h-l.height)//2),l); s.save(p)
for n in('','-1','-2'): splash(2732,2732,I+f'Splash.imageset/splash-2732x2732{n}.png')
import glob
for p in glob.glob(A+'drawable*/splash.png'):
    w,h=Image.open(p).size; splash(w,h,p)
