# ORBIT POP kabartma logo: harfler + O yerine halkalı gezegen
import numpy as np,cv2,sys
from PIL import Image,ImageDraw,ImageFont
from fontTools.ttLib import TTFont
F='/tmp/w/lilita.ttf'
t=TTFont('/home/claude/orbit/node_modules/@fontsource/lilita-one/files/lilita-one-latin-400-normal.woff2');t.flavor=None;t.save(F)
SS=2;W,H=1400*SS,900*SS
def text(s,size,cx,cy,sp=0,arch=0):
    f=ImageFont.truetype(F,size);m=Image.new('L',(W,H),0)
    ws=[f.getlength(c) for c in s];tot=sum(ws)+sp*(len(s)-1);x=cx-tot/2
    pos=[]
    for c,w in zip(s,ws):
        u=(x+w/2-cx)/(tot/2);g=Image.new('L',(int(w)+200,size+200),0);ImageDraw.Draw(g).text((100,60),c,font=f,fill=255)
        g=g.rotate(-u*arch*.9,resample=Image.BICUBIC,center=(100+w/2,60+size*.55));y=cy-size*.62+u*u*arch*size*.012
        if c!='O' or s!='ORBIT':m.paste(255,(int(x-100),int(y-60)),g)
        pos.append((x+w/2,cy+u*u*arch*size*.012,w));x+=w+sp
    return np.array(m).astype(np.float32)/255,pos
def emboss(m,top,bot,bev,edge):
    b=(m>.5).astype(np.uint8);d=cv2.distanceTransform(b,cv2.DIST_L2,5);d=cv2.GaussianBlur(d,(0,0),2.2*SS);h=np.minimum(d/bev,1);h=np.sin(h*np.pi/2)
    h=cv2.GaussianBlur(h,(0,0),bev*.16);gx=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)*bev*.28;gy=cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)*bev*.28
    n=np.dstack([-gx,-gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
    L=np.array([-.45,-.72,.55]);L/=np.linalg.norm(L);df=np.clip(n@L,0,1);ys=np.where(b.any(1))[0];y=np.clip((np.arange(H)-ys[0])/(ys[-1]-ys[0]),0,1)[:,None,None]
    c=np.array(top)*(1-y)+np.array(bot)*y;c=c*(.62+.66*df[...,None]);hv=np.array([-.25,-.45,1.]);hv/=np.linalg.norm(hv);sp=np.clip(n@hv,0,1)**38;c=c+sp[...,None]*.0
    rim=np.clip(-(n[...,1])-.35,0,1)*1.1;c=c+rim[...,None]*np.array([1,1,1])
    gl=(y[...,0]<.46+.05*np.sin(np.arange(W)/W*9)[None]).astype(np.float32);gl=cv2.GaussianBlur(np.broadcast_to(gl,(H,W)).copy(),(0,0),3*SS);ins=np.clip((d-bev*.55)/(4*SS),0,1);c=c+(gl*ins*.17)[...,None]
    return np.clip(c,0,1)
def comp(dst,a,rgb,al):al=al[...,None];dst[...,:3]=(rgb*al+dst[...,:3]*dst[...,3:]*(1-al))/np.maximum(al+dst[...,3:]*(1-al),1e-6);dst[...,3:]=al+dst[...,3:]*(1-al)
C=np.zeros((H,W,4),np.float32)
s1=int(330*SS);m1,p1=text('ORBIT',s1,W/2+20*SS,300*SS,8*SS,7);m2,p2=text('POP',int(430*SS),W/2,640*SS,10*SS,-5)
ox,oy,ow=p1[0];R=int(128*SS);pc=(int(ox-8*SS),int(oy-0*SS))
pm=np.zeros((H,W),np.float32);cv2.circle(pm,pc,R,1,-1,cv2.LINE_AA)
al=np.maximum(np.maximum(m1,m2),pm)
def dil(m,r):return cv2.dilate(m,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1)))
sh=cv2.GaussianBlur(np.roll(dil(al,20*SS),26*SS,0),(0,0),16*SS);comp(C,None,np.array([.02,.0,.10]),sh*.6)
for i in range(18*SS,0,-2):comp(C,None,np.array([.10,.03,.36]),np.roll(dil(al,16*SS),i+4*SS,0))if i%8==0 else None
comp(C,None,np.array([.16,.06,.52]),dil(al,18*SS));comp(C,None,np.array([1,1,1]),cv2.GaussianBlur(dil(al,8*SS),(0,0),1.2))
comp(C,None,emboss(m1,(1.0,.98,1.0),(.45,.78,1.0),15*SS,0),m1)
comp(C,None,emboss(m2,(1.0,.93,.30),(1.0,.40,.06),19*SS,0),m2)
# gezegen (ruby değil: mavi küre) + halka
orb=np.frombuffer(open('/tmp/w/raw/orb_cosmic_gloss_cyan.rgba','rb').read(),np.uint8).reshape(192,192,4).astype(np.float32)/255
D=int(R*2/.80);o=cv2.resize(orb,(D,D),interpolation=cv2.INTER_CUBIC);o=np.clip(o,0,1);x0,y0=pc[0]-D//2,pc[1]-D//2
lay=np.zeros((H,W,4),np.float32);lay[y0:y0+D,x0:x0+D]=o;comp(C,None,lay[...,:3],lay[...,3])
yy,xx=np.mgrid[0:H,0:W].astype(np.float32);a=-.36;X=(xx-pc[0])*np.cos(a)+(yy-pc[1])*np.sin(a);Y=-(xx-pc[0])*np.sin(a)+(yy-pc[1])*np.cos(a)
e=np.hypot(X/(R*1.50),Y/(R*.44));rg=np.clip(1-np.abs(e-1)/.115,0,1);rg=np.clip(rg*3,0,1);front=(Y>0)|(np.hypot(xx-pc[0],yy-pc[1])>R*.99)
ringc=np.array([1,.82,.30])*(.55+.55*np.clip(1-np.abs(e-1.0)/.115,0,1))[...,None]+np.clip(1-np.abs(e-.97)/.03,0,1)[...,None]*.5
out=np.clip(1-np.abs(e-1)/.155,0,1);comp(C,None,np.array([.16,.06,.52]),np.clip(out*3,0,1)*front);comp(C,None,np.clip(ringc,0,1),rg*front)
for (ang,name,r) in((.55,'ruby',34),(3.55,'emerald',30)):
    px=pc[0]+np.cos(ang)*R*1.5*np.cos(a)-np.sin(ang)*R*.44*np.sin(a);py=pc[1]+np.cos(ang)*R*1.5*np.sin(a)+np.sin(ang)*R*.44*np.cos(a)
    q=np.frombuffer(open(f'/tmp/w/raw/orb_cosmic_gloss_{name}.rgba','rb').read(),np.uint8).reshape(192,192,4).astype(np.float32)/255;d=int(r*SS*2/.8);q=np.clip(cv2.resize(q,(d,d),interpolation=cv2.INTER_AREA),0,1)
    l=np.zeros_like(C);l[int(py)-d//2:int(py)-d//2+d,int(px)-d//2:int(px)-d//2+d]=q;comp(C,None,l[...,:3],l[...,3])
im=Image.fromarray((np.clip(C,0,1)*255).astype(np.uint8),'RGBA');im=im.resize((W//SS,H//SS),Image.LANCZOS);im=im.crop(im.getbbox());im.save('/tmp/w/logo.png');print(im.size)
b=Image.new('RGB',im.size,(60,30,110));b.paste(im,(0,0),im);b.save('/tmp/w/logo_p.jpg')
