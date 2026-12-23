// Dünya manzaraları: ışın yürütmeli arazi + nesneler + gök; renk (doğrusal float) ve derinlik üretir
#include "common.h"
#define W_ 1080
#define H_ 2340
static int S;                       // sahne: 0 başlık, 1..5 dünyalar
typedef struct{V p;float r,h,a,b;V c;int t;float br;}O;static O ob[128];static int no=0;
static V sunD,sunC,fogC,ambU,ambD;static V cam,tgt;static float fogK,foc;
static float hgt(float x,float z,int o){
  switch(S){
   case 1:return .55f*(fbm(v3(x*.35f,0,z*.35f),o)-.45f)*3.2f+.35f*sst(1.5f,5.f,fabsf(x))*3;
   case 2:return (fbm(v3(x*.5f,3,z*.5f),o)-.5f)*2.6f+.9f*sst(1.2f,5.f,fabsf(x));
   case 3:{float h=(fbm(v3(x*.42f,7,z*.42f),o)-.5f)*2.2f;float d=hypotf(x-1.8f,(z-15)*.9f);h+=6.2f*expf(-d*.36f)-3.2f*sst(1.35f,.2f,d);d=hypotf(x+5.4f,(z-19)*.9f);h+=5.2f*expf(-d*.34f)-2.2f*sst(1.2f,.2f,d);return h+.5f*sst(1.5f,5,fabsf(x));}
   case 4:{float r=1-fabsf(2*fbm(v3(x*.32f,1,z*.32f),o)-1);return (r*r-.55f)*1.9f+1.6f*sst(2.f,7.f,fabsf(x))*r+2.6f*sst(12,24,z)*r*r;}
   case 5:return -90;
   default:return -90;}}
static float hexc_(V p,float r,float h){float a=atan2f(p.z,p.x);a-=1.0472f*roundf(a/1.0472f);float l=hypotf(p.x,p.z)*cosf(a);float tip=sat((h-p.y)/(r*2.0f));return fmaxf(l-r*tip,fmaxf(-p.y-.6f,p.y-h))*.62f;}
static float objd(O*o,V p,int*m){V q=sub(p,o->p);*m=2;
  if(o->t==0){ // mantar
    float hh=o->h;float bend=.12f*sinf(q.y*1.6f+o->a)*o->r*2;q.x-=bend*q.y/hh;float st=hypotf(q.x,q.z)-o->r*(.17f+.10f*sst(.4f*hh,0,q.y));st=fmaxf(st,fmaxf(q.y-hh,-q.y-.5f))*.7f;
    V c=v3(q.x,q.y-hh,q.z);float k=o->r;float cap=(len(v3(c.x/k,(c.y)/(k*.72f),c.z/k))-1)*k*.62f;float und=(len(v3(c.x/(k*.93f),(c.y+k*.16f)/(k*.55f),c.z/(k*.93f)))-1)*k*.5f;cap=fmaxf(cap,fmaxf(-und,-c.y-.10f*k));
    if(st<cap){*m=3;return st;}*m=4;return cap;}
  if(o->t==1){q=rotx(rotz(q,o->a),o->b);*m=5;return hexc_(q,o->r,o->h);}
  if(o->t==2){float b=len(q)-o->r*1.35f;if(b>.35f)return b;float d=len(v3(q.x,q.y*1.25f,q.z))-o->r;d-=(fbm(add(mul(q,1.7f/o->r),v3(o->a*9,0,3)),5)-.5f)*o->r*1.05f;*m=6;return d*.55f;}
  if(o->t==3){*m=7;return len(q)-o->r;}
  return 9;}
static float map(V p,int*m,int o){float d=(p.y-hgt(p.x,p.z,o))*(S==3?.42f:.52f);*m=1;for(int i=0;i<no;i++){float R=ob[i].br;V q=sub(p,ob[i].p);q.y-=ob[i].h*.5f;float bd=len(q)-R;if(bd>.4f){if(bd<d){d=bd;*m=1;}continue;}int mm;float e=objd(&ob[i],p,&mm);if(e<d){d=e;*m=mm|(i<<8);}}return d;}
static float stars(V d){float s=0;for(int k=0;k<3;k++){float f=70+70*k;V p=mul(d,f);int x=(int)floorf(p.x),y=(int)floorf(p.y),z=(int)floorf(p.z);float h=h3(x,y,z+k*77);if(h>.982f){V c=v3(x+.3f+.4f*h3(x+9,y,z),y+.3f+.4f*h3(x,y+9,z),z+.3f+.4f*h3(x,y,z+9));float r=len(sub(p,c));float b=(h-.982f)/.018f;s+=expf(-r*r*(46-22*b*b))*(.15f+2.6f*b*b*b*b);}}return s;}
static V neb(V d,V a,V b,V c,float sc,float off){V p=add(mul(d,sc),v3(off,off*.7f,1));float w=fbm(p,4);float n=fbm(add(p,v3(w*2.2f,w*1.7f,0)),7);float n2=fbm(add(mul(p,1.8f),v3(4,w*2,8)),6);float k=sst(.42f,.78f,n);V r=mix(a,b,k);r=add(r,mul(c,powf(sst(.50f,.80f,n2),2)*k*1.4f));float dust=sst(.5f,.72f,fbm(add(mul(p,2.3f),v3(w,9,2)),6));return mul(r,1-.6f*dust);}
static float isph(V ro,V rd,V c,float r){V o=sub(ro,c);float b=dot(o,rd),q=dot(o,o)-r*r,h=b*b-q;return h<0?-1:-b-sqrtf(h);}
// halkalı gaz devi. dönüş: örtme
static float planet(V rd,V c,float r,V L,V c1,V c2,V c3,V ax,float ri,float rr,V rc,V*col,int kind){float cov=0;V o=v3(0,0,0);V out=v3(0,0,0);float t=isph(o,rd,c,r);float tr=-1;V rcol=v3(0,0,0);float ra=0;
  if(rr>0){float dn=dot(rd,ax);tr=dot(c,ax)/dn;if(tr>0){V q=sub(mul(rd,tr),c);float l=len(q)/r;if(l>ri&&l<rr){float u=(l-ri)/(rr-ri);ra=(.35f+.65f*ns(v3(u*46,1,1)))*(.5f+.5f*ns(v3(u*150,3,1)))*sst(0,.05f,u)*sst(1,.85f,u);ra*=1-.85f*sst(.03f,.015f,fabsf(u-.55f));V sh=q;float bb=dot(sh,L);float dd=len(sub(sh,mul(L,bb)));float shd=bb<0&&dd<r?sst(.92f*r,r,dd):1;rcol=mul(mix(rc,c2,u*.6f),(.15f+1.25f*shd));ra=sat(ra*1.15f);}}}
  if(t>0){V p=mul(rd,t),n=norm(sub(p,c));float lat=dot(n,ax);V T=norm(cross(ax,v3(.3f,.2f,1)));V B=cross(ax,T);V q=v3(dot(n,T),lat,dot(n,B));V s;
    if(kind==0){float w=fbm(v3(q.x*3,q.y*7,q.z*3),5);float b=fbm(v3(q.x*.8f+w*.8f,q.y*9+w*1.6f,q.z*.8f),5);s=mix(c1,c2,sst(.3f,.7f,b));s=mix(s,c3,sst(.58f,.75f,fbm(v3(q.x*2,q.y*18+w*3,q.z*2),4))*.7f);}
    else if(kind==1){float e;voro(mul(q,3.6f),&e);float f=fbm(mul(q,5),6);s=mix(c1,c2,f);float cr=1-sst(0,.11f,e+.10f*(f-.5f));out=add(out,mul(c3,powf(cr,3)*2.0f*sst(.35f,.62f,f)));}
    else{float f=fbm(mul(q,3.4f),7);s=mix(c1,c2,sst(.35f,.65f,f));float d=voro(mul(q,4.5f),0);s=mul(s,.55f+.45f*sst(.12f,.34f,d));}
    float nl=dot(n,L);float li=sst(-.10f,.95f,nl);float shr=1;if(rr>0){float k=dot(sub(c,p),ax)/dot(L,ax);if(k>0){float l=len(sub(add(p,mul(L,k)),c))/r;if(l>ri&&l<rr)shr=.55f;}}
    out=add(out,mul(s,li*1.9f*shr+.02f));float fr=powf(1-sat(-dot(n,rd)),3);out=add(out,mul(c2,fr*(.15f+1.5f*li)));cov=1;}
  else{V oc=c;float b=dot(oc,rd);float d=sqrtf(fmaxf(dot(oc,oc)-b*b,0));float g=expf(-(d-r)/r*9);V n=norm(sub(mul(rd,b),c));out=mul(c2,g*.55f*sst(-.4f,.8f,dot(n,L)));}
  if(ra>0&&(t<0||tr<t)){out=mix(out,rcol,ra);cov=fmaxf(cov,ra);}
  *col=out;return cov;}
static V blackhole(V rd,float u0){ // kütleçekim mercekli kara delik
  V ro=v3(0,.0f,-17);V p=ro,v=rd;V col=v3(0,0,0);float tr=1;V nx=norm(v3(.30f,.955f,-.17f));V h=cross(p,v);float h2=dot(h,h);
  for(int i=0;i<420;i++){float r2=dot(p,p),r=sqrtf(r2);float dt=cl(r*.055f,.02f,.6f);V a=mul(p,-1.5f*h2/(r2*r2*r));v=add(v,mul(a,dt));V q=add(p,mul(v,dt));if(r<1.f){tr=0;break;}
    float d0=dot(p,nx),d1=dot(q,nx);if(d0*d1<0){float k=d0/(d0-d1);V x=mix(p,q,k);float l=len(x);if(l>2.1f&&l<8.4f){V tx=norm(cross(nx,x));float dop=dot(tx,norm(v));float be=powf(1.f/(1+.52f*dop),3);float u=(l-2.1f)/6.3f;V e1=norm(cross(nx,v3(0,0,1))),e2=cross(nx,e1);float an=atan2f(dot(x,e2),dot(x,e1));
        float tw=an+5.5f/sqrtf(l);float f=fbm(v3(cosf(tw)*l*.9f,sinf(tw)*l*.9f,l*2.6f),6);float g=fbm(v3(l*7,2,cosf(tw)*1.2f),4);float den=sst(.25f,.72f,f*.65f+g*.45f)*sst(0,.05f,u)*powf(1-u,1.25f);
        V c=mix(v3(3.6f,2.4f,1.9f),v3(2.0f,.30f,.75f),sst(0,.35f,u));c=mix(c,v3(.42f,.10f,1.1f),sst(.3f,1,u));col=add(col,mul(c,den*be*tr*.80f));tr*=1-sat(den*1.1f);}}
    p=q;if(r>19&&dot(p,v)>0)break;}
  if(tr>0){V d=norm(v);V b=neb(d,v3(.006f,.003f,.022f),v3(.11f,.018f,.14f),v3(.35f,.12f,.45f),2.3f,3);b=add(b,mul(v3(1,.95f,1),stars(d)*.9f));col=add(col,mul(b,tr));}
  return col;}
static V sky(V d){V c=v3(0,0,0),pc;float k;
  if(S==1){c=neb(d,v3(.002f,.014f,.022f),v3(.010f,.105f,.10f),v3(.12f,.40f,.22f),2.4f,1);c=add(c,mul(v3(.85f,1,.95f),stars(d)));c=add(c,mul(v3(.03f,.30f,.22f),expf(-fmaxf(d.y+.02f,0)*7)));
    k=planet(d,v3(2.6f,8.6f,15.5f),3.1f,norm(v3(-.75f,.35f,-.6f)),v3(.02f,.16f,.20f),v3(.16f,.62f,.52f),v3(.85f,.9f,.55f),norm(v3(-.35f,.88f,-.38f)),1.35f,2.25f,v3(.75f,.95f,.70f),&pc,0);c=add(mul(c,1-k),pc);
    k=planet(d,v3(-3.7f,9.9f,20),.72f,norm(v3(.6f,.4f,-.6f)),v3(.15f,.10f,.2f),v3(.6f,.45f,.62f),v3(1,1,1),v3(0,1,0),0,0,v3(0,0,0),&pc,2);c=add(mul(c,1-k),pc);}
  else if(S==2){c=neb(d,v3(.010f,.003f,.036f),v3(.085f,.022f,.20f),v3(.25f,.22f,.75f),2.1f,5);c=add(c,mul(v3(.9f,.9f,1),stars(d)));c=add(c,mul(v3(.26f,.09f,.50f),expf(-fmaxf(d.y+.02f,0)*6)));
    k=planet(d,v3(-2.2f,9.3f,16),2.7f,norm(v3(.75f,.45f,-.45f)),v3(.10f,.06f,.26f),v3(.50f,.42f,.95f),v3(.8f,.95f,1),v3(0,1,0),0,0,v3(0,0,0),&pc,2);c=add(mul(c,1-k),pc);}
  else if(S==3){float w=fbm(v3(d.x*4,d.y*5,1),4);float s=fbm(v3(d.x*3.2f+w*1.5f,d.y*5-w*2,3),6);c=mix(v3(.018f,.005f,.010f),v3(.17f,.035f,.012f),sst(.3f,.75f,s));c=add(c,mul(v3(1.0f,.27f,.045f),expf(-fmaxf(d.y+.03f,0)*6.2f)*(.35f+.9f*s)));c=add(c,mul(v3(1,.8f,.6f),stars(d)*.6f*sst(.2f,.5f,d.y)));
    k=planet(d,v3(-2.4f,9.4f,16),2.9f,norm(v3(.6f,-.75f,-.4f)),v3(.03f,.015f,.018f),v3(.20f,.10f,.07f),v3(1.f,.28f,.04f),v3(0,1,0),0,0,v3(0,0,0),&pc,1);c=add(mul(c,1-k),pc);}
  else if(S==4){c=mix(v3(.006f,.022f,.075f),v3(.002f,.004f,.022f),sst(0,.8f,d.y));c=add(c,mul(neb(d,v3(0,0,0),v3(.012f,.035f,.12f),v3(.05f,.1f,.3f),2.f,8),.9f));c=add(c,mul(v3(.8f,.92f,1),stars(d)));c=add(c,mul(v3(.10f,.32f,.55f),expf(-fmaxf(d.y+.02f,0)*7)));
    for(int i=0;i<40;i++){float y=3.4f+i*.17f;if(d.y<.03f)break;float t=y/d.y;V p=mul(d,t);float n=fbm(v3(p.x*.17f+4,1.5f,p.z*.12f),4);float x=p.x*.62f+n*6+1.1f;float cu=powf(.5f+.5f*sinf(x*1.6f+p.z*.13f),9);float ray=.55f+.45f*ns(v3(x*9,p.z*.3f,2));float g=cu*ray*expf(-i*.085f)*sst(26,8,t);V a=mix(v3(.05f,1.0f,.55f),v3(.45f,.12f,1.0f),sat(i/26.f));c=add(c,mul(a,g*.13f));}}
  else if(S==5){V r=rotx(d,.20f);r=roty(r,.0f);c=blackhole(norm(v3(r.x,r.y,r.z)),0);}
  else{c=neb(d,v3(.012f,.006f,.050f),v3(.13f,.035f,.24f),v3(.55f,.18f,.50f),2.0f,2);c=add(c,mul(v3(1,.95f,1),stars(d)));float hz=expf(-fmaxf(d.y+.03f,0)*4.6f);c=add(c,mul(v3(.95f,.26f,.42f),hz*.62f));c=add(c,mul(v3(1.f,.55f,.25f),expf(-fmaxf(d.y+.03f,0)*13)*.7f));
    k=planet(d,v3(1.0f,8.4f,14.5f),3.3f,norm(v3(-.75f,.15f,-.55f)),v3(.09f,.05f,.40f),v3(.32f,.45f,1.0f),v3(1.0f,.65f,.95f),norm(v3(-.42f,.84f,-.34f)),1.32f,2.35f,v3(1.0f,.72f,.80f),&pc,0);c=add(mul(c,1-k),pc);
    k=planet(d,v3(-3.9f,9.4f,19),.85f,norm(v3(.6f,.1f,-.6f)),v3(.3f,.08f,.10f),v3(1.0f,.45f,.38f),v3(1,.8f,.6f),v3(.1f,1,0),0,0,v3(0,0,0),&pc,0);c=add(mul(c,1-k),pc);}
  return c;}
static V glow(V ro,V rd,float t){V g=v3(0,0,0);for(int i=0;i<no;i++){O*o=&ob[i];if(o->t==0||o->t==1||o->t==3){V c=o->p;c.y+=o->t==0?o->h*.95f:o->h*.55f;float b=dot(sub(c,ro),rd);if(b<0||b>t+.8f)continue;float d=len(sub(add(ro,mul(rd,b)),c));float k=o->t==0?.050f:o->t==3?.03f:.032f;g=add(g,mul(o->c,k*o->r*o->r/(d*d+.10f*o->r)));}}return g;}
static V obE(V p,V n){V e=v3(0,0,0);for(int i=0;i<no;i++){O*o=&ob[i];if(o->t==2)continue;V c=o->p;c.y+=o->t==0?o->h*.8f:o->h*.5f;V l=sub(c,p);float d2=dot(l,l);if(d2>14)continue;float k=sat(dot(n,norm(l))*.7f+.3f);e=add(e,mul(o->c,k*o->r*1.3f/(d2+.25f)));}return e;}
static float cloudD(V p){float b=-.55f;float h=p.y-b;if(h>.9f)return 0;float big=ns(v3(p.x*.42f+2,0,p.z*.42f));float f=fbm(v3(p.x*.95f,p.y*1.5f,p.z*.95f+3),6);return sat((f*1.5f+big*.75f-.80f-h*1.15f)*4.5f);}
static V trace(V ro,V rd,float*dep){float t=.05f;int m=0,hit=0;V bg;float tm=S==5?30:46;
  for(int i=0;i<260&&t<tm;i++){V p=add(ro,mul(rd,t));if(S!=5&&S!=0&&p.y>9&&rd.y>0)break;float d=map(p,&m,5);if(d<.0011f*t+.0006f){hit=1;break;}t+=d;}
  V c;if(!hit){c=sky(rd);t=60;}
  else{V p=add(ro,mul(rd,t));float e=.0012f*t+.0008f;int q;V n=norm(v3(map(add(p,v3(e,0,0)),&q,9)-map(sub(p,v3(e,0,0)),&q,9),map(add(p,v3(0,e,0)),&q,9)-map(sub(p,v3(0,e,0)),&q,9),map(add(p,v3(0,0,e)),&q,9)-map(sub(p,v3(0,0,e)),&q,9)));
    int id=m>>8,mt=m&255;O*o=&ob[id];float ao=1;for(int i=1;i<=4;i++){float h=.10f*i;ao-=(h-map(add(p,mul(n,h)),&q,4))*.9f/(i+.5f);}ao=cl(ao,.12f,1);
    float sh=1;{float s=.06f;for(int i=0;i<34&&s<9;i++){float d=map(add(p,mul(sunD,s)),&q,4);if(d<.003f){sh=0;break;}sh=fminf(sh,10*d/s);s+=cl(d,.04f,.6f);}}
    float df=sat(dot(n,sunD))*sh;V al=v3(.1f,.1f,.1f),em=v3(0,0,0);float sp=0,gl=20;float fr=powf(1-sat(-dot(n,rd)),4);
    if(mt==1){float f=fbm(mul(p,2.6f),5),sl=n.y;
      if(S==1){al=mix(v3(.030f,.050f,.060f),v3(.012f,.105f,.062f),sst(.55f,.85f,sl)*(.3f+f));float d=voro(v3(p.x*3.1f,p.y*3.1f,p.z*3.1f),0);float g=sst(.17f,.0f,d)*sst(.55f,.8f,sl);em=mul(mix(v3(.15f,1,.62f),v3(.1f,.65f,1),ns(mul(p,.9f))),g*g*2.4f);}
      if(S==2){al=mix(v3(.020f,.012f,.045f),v3(.070f,.045f,.14f),f);sp=.35f;float e2;voro(mul(p,1.9f),&e2);em=mul(v3(.40f,.18f,1.f),(1-sst(0,.045f,e2))*.55f*sst(.35f,.65f,fbm(mul(p,.6f),3)));}
      if(S==3){al=mix(v3(.020f,.014f,.016f),v3(.085f,.055f,.050f),f);float h=hgt(p.x,p.z,5);float e2;float w=fbm(mul(p,1.1f),4);voro(v3(p.x*.75f+w,p.y*.3f,p.z*.75f+w),&e2);float r=1-sst(.0f,.13f,e2);r=fmaxf(r,sst(-.52f,-.86f,h)*(.55f+.6f*f));float cone=hypotf(p.x-1.8f,(p.z-15)*.9f);r=fmaxf(r,sst(1.0f,.4f,cone));r*=sst(.2f,.55f,fbm(mul(p,.55f),3)+.18f);em=mul(mix(v3(1.f,.10f,.01f),v3(1.f,.62f,.12f),r*r),r*r*4.6f);}
      if(S==4){al=mix(v3(.045f,.12f,.25f),v3(.34f,.52f,.70f),sst(.55f,1.02f,sl)*(.25f+.5f*f));sp=.5f;gl=90;float e2;voro(mul(p,1.3f),&e2);em=add(mul(v3(.03f,.16f,.32f),.5f*fr+.25f),mul(v3(.08f,.55f,.9f),(1-sst(0,.030f,e2))*.16f));}}
    else if(mt==3){al=v3(.22f,.30f,.28f);em=mul(o->c,.16f+.5f*sst(.3f,1.f,(p.y-o->p.y)/o->h));}
    else if(mt==4){V k=sub(p,o->p);k.y-=o->h;float und=sst(.05f,-.35f,n.y);float a=atan2f(k.x,k.z);al=mul(o->c,.50f);em=mul(o->c,.18f+.45f*fr);float d=voro(add(mul(k,2.6f/o->r),v3(id*3.1f,0,0)),0);float sp2=sst(.36f,.28f,d)*sst(.0f,.3f,n.y);em=add(em,mul(mix(o->c,v3(1,1,1),.55f),sp2*1.0f));em=add(em,mul(mix(o->c,v3(1,1,.8f),.35f),und*(.8f+.7f*sst(.0f,1.f,fabsf(sinf(a*22))))));sp=.7f;gl=50;}
    else if(mt==5){V k=sub(p,o->p);float y=sat(k.y/o->h);float in=fbm(add(mul(p,2.4f),mul(rd,.6f)),4);al=mul(o->c,.30f);em=mul(o->c,.12f+.55f*in*in*1.8f+.75f*fr+.30f*(1-y));em=add(em,mul(v3(.7f,.8f,1),powf(in,5)*3));sp=1.3f;gl=40;V r=refl(rd,n);em=add(em,mul(neb(r,v3(.01f,.01f,.04f),v3(.10f,.08f,.3f),v3(.5f,.5f,1),2,5),.25f+fr));}
    else if(mt==6){float f=fbm(mul(p,3.2f),5);al=mix(v3(.030f,.024f,.045f),v3(.13f,.10f,.17f),f);float e2;voro(mul(p,2.1f/o->r*.6f),&e2);em=mul(o->c,(1-sst(0,.05f,e2))*.9f);sp=.3f;}
    else if(mt==7){V r=refl(rd,n),T=refr(rd,n,1/1.18f);V a=sky(norm(r)),b=sky(norm(T));float f=.05f+.95f*fr;al=mul(o->c,.10f);em=add(mul(mulv(b,add(mul(o->c,1.2f),v3(.15f,.15f,.15f))),1.2f),mul(a,f*1.4f));em=add(em,mul(o->c,.10f+fr*1.3f+.55f*powf(sat(dot(n,norm(v3(.35f,-.8f,-.25f)))),2)));float hl=dot(n,norm(v3(-.52f,.62f,-.58f)));em=add(em,mul(v3(1,1,1),sst(.945f,.965f,hl)*1.6f+sst(.75f,1,hl)*.12f));df=0;}
    float back=sat(dot(n,norm(v3(-sunD.x,.1f,-sunD.z))));c=mulv(al,add(mul(sunC,df),add(mul(mix(ambD,ambU,n.y*.5f+.5f),ao),mul(ambU,back*.35f))));if(mt!=7)c=add(c,mulv(al,mul(obE(p,n),1.6f)));
    if(sp>0)c=add(c,mul(sunC,sp*powf(sat(dot(refl(rd,n),sunD)),gl)*sh*.7f));c=add(c,em);
    float fg=1-expf(-powf(t*fogK,1.35f));fg*=mixf(1,.55f,sst(0,4,p.y));c=mix(c,fogC,sat(fg));}
  if(S==0){ // bulut denizi
    float t0=rd.y<-.001f?(.35f-ro.y)/rd.y:1e9f;if(ro.y<.35f)t0=0;float t1=rd.y<-.001f?(-1.3f-ro.y)/rd.y:0;t1=fminf(t1,60);float tr=1;V a=v3(0,0,0);if(t0<t1){int n=70;float dt=(t1-t0)/n;for(int i=0;i<n&&tr>.02f;i++){float s=t0+dt*(i+.5f);if(s>t)break;V p=add(ro,mul(rd,s));float d=cloudD(p);if(d>.01f){float l=cloudD(add(p,mul(sunD,.30f)))+cloudD(add(p,v3(-.1f,.28f,.05f)));float li=expf(-l*1.1f);V k=add(mul(v3(1.35f,.50f,.46f),li),v3(.055f,.030f,.17f));k=mix(k,v3(.75f,.24f,.40f),1-expf(-s*.045f));float q=1-expf(-d*dt*5.5f);a=add(a,mul(k,q*tr));tr*=1-q;}}if(tr<.98f&&t>50){t=mixf(t0,60,tr);}c=add(mul(c,tr),a);}}
  c=add(c,mul(glow(ro,rd,t),S==0?.6f:1.f));
  if(S>=1&&S<=4){float y=ro.y+rd.y*3;(void)y;float mist=expf(-fabsf(rd.y+.045f)*16)*.35f;c=add(c,mul(fogC,mist*(t>20?1:.35f)));}
  *dep=t;return c;}
static void add_(float x,float z,int t,float r,float h,float a,float b,V c,float dy){O*o=&ob[no++];float y=S==5||S==0?0:hgt(x,z,5);o->p=v3(x,y+dy,z);o->t=t;o->r=r;o->h=h;o->a=a;o->b=b;o->c=c;o->br=(t==0?fmaxf(h*.5f,0)+r*1.25f:t==1?h*.62f+r+.6f:r*1.4f)+.1f;}
static void setup(void){unsigned s=1234+S*77;cam=v3(0,1.25f,-3.2f);tgt=v3(0,2.75f,6);foc=1.32f;fogK=.040f;
  if(S==1){sunD=norm(v3(-.55f,.55f,-.30f));sunC=v3(.55f,1.15f,1.0f);fogC=v3(.012f,.13f,.115f);ambU=v3(.10f,.30f,.32f);ambD=v3(.02f,.08f,.06f);
    V C[4]={v3(.08f,1.0f,.55f),v3(.06f,.62f,1.0f),v3(.75f,.25f,1.0f),v3(1.0f,.55f,.18f)};
    add_(-1.55f,1.2f,0,.62f,1.75f,.3f,0,C[1],-.05f);add_(1.62f,1.9f,0,.80f,2.35f,1.f,0,C[0],-.05f);add_(-2.3f,3.3f,0,.95f,3.1f,2.f,0,C[2],-.05f);add_(.95f,.35f,0,.24f,.55f,0,0,C[3],-.02f);add_(-.78f,.2f,0,.20f,.42f,0,0,C[0],-.02f);add_(-1.15f,-.1f,0,.14f,.30f,0,0,C[3],-.02f);add_(1.28f,.1f,0,.15f,.36f,0,0,C[1],-.02f);
    for(int i=0;i<46;i++){float z=i<14?.2f+rnd(&s)*3:3+rnd(&s)*13,x=(i%2?1:-1)*(z+3.2f)*(.12f+.30f*rnd(&s));float r=i<14?.07f+rnd(&s)*.12f:.18f+rnd(&s)*.5f;add_(x,z,0,r,r*(1.6f+1.8f*rnd(&s)),rnd(&s)*6,0,C[(int)(rnd(&s)*3.4f)],-.05f);}}
  if(S==2){sunD=norm(v3(.6f,.6f,-.30f));sunC=v3(.95f,.80f,1.45f);fogC=v3(.060f,.024f,.15f);ambU=v3(.20f,.15f,.42f);ambD=v3(.05f,.02f,.12f);
    V C[4]={v3(.55f,.16f,1.f),v3(.12f,.55f,1.f),v3(1.f,.22f,.75f),v3(.25f,.85f,1.f)};
    for(int i=0;i<62;i++){float z,x;if(i<26){float sd=i%2?1:-1;z=-.6f+rnd(&s)*4.6f;x=sd*(z+3.2f)*(.25f+.17f*rnd(&s));}else{z=4.f+rnd(&s)*11;x=(rnd(&s)-.5f)*(z+3.2f)*.92f;if(fabsf(x)<.9f)x*=2.2f;}
      float r=(.045f+rnd(&s)*.075f)*(1+.16f*(z+1));float h=r*(5+7*rnd(&s));add_(x,z,1,r,h,(x<0?1:-1)*(.12f-.62f*rnd(&s))*.9f,(rnd(&s)-.5f)*.7f,C[(int)(rnd(&s)*3.99f)],-.15f);}}
  if(S==3){sunD=norm(v3(-.5f,.35f,-.55f));sunC=v3(1.0f,.42f,.20f);fogC=v3(.26f,.055f,.018f);ambU=v3(.20f,.075f,.06f);ambD=v3(.30f,.07f,.015f);fogK=.036f;
    for(int i=0;i<16;i++){float z=1+rnd(&s)*9,x=(rnd(&s)<.5f?-1:1)*(1.0f+z*.25f+rnd(&s)*1.6f);float r=.18f+rnd(&s)*.35f;add_(x,z,2,r,.0f,rnd(&s)*9,0,v3(1,.25f,.03f),r*.4f+(i%3==0?1.6f+rnd(&s)*2.4f:0));}}
  if(S==4){sunD=norm(v3(.45f,.45f,-.6f));sunC=v3(.75f,1.05f,1.45f);fogC=v3(.035f,.115f,.23f);ambU=v3(.12f,.30f,.50f);ambD=v3(.04f,.10f,.20f);
    V C[3]={v3(.10f,.55f,1.f),v3(.15f,.85f,1.f),v3(.30f,.45f,1.f)};for(int i=0;i<56;i++){float z=-.6f+rnd(&s)*(i<18?4:13),x=(i%2?1:-1)*(z+3.2f)*(.20f+.24f*rnd(&s));float r=(.05f+rnd(&s)*.06f)*(1+.16f*(z+1));add_(x,z,1,r,r*(5+6*rnd(&s)),(x<0?1:-1)*(.1f-.4f*rnd(&s)),(rnd(&s)-.5f)*.4f,C[i%3],-.12f);}}
  if(S==5){cam=v3(0,0,-3.2f);tgt=v3(0,.55f,6);foc=1.15f;sunD=norm(v3(-.2f,.75f,.45f));sunC=v3(1.5f,.55f,.95f);fogC=v3(.05f,.012f,.08f);fogK=.020f;ambU=v3(.18f,.07f,.24f);ambD=v3(.05f,.02f,.10f);
    float a[][4]={{-1.5f,-3.0f,2.2f,1.0f},{1.7f,-3.3f,2.6f,1.15f},{.1f,-4.4f,3.4f,1.5f},{-2.5f,-1.9f,5.f,.75f},{2.6f,-1.7f,5.6f,.62f},{-1.1f,-1.75f,4.2f,.26f},{1.25f,-1.55f,4.f,.20f},{2.2f,3.9f,6.f,.34f},{-2.4f,4.3f,7.f,.42f},{-2.0f,.3f,6.5f,.20f},{2.3f,1.0f,7.5f,.22f},{.5f,-2.3f,5.f,.18f}};
    for(int i=0;i<12;i++)add_(a[i][0],a[i][2],2,a[i][3],0,i*1.7f,0,v3(1,.18f,.75f),a[i][1]);}
  if(S==0){cam=v3(0,1.0f,-3.2f);tgt=v3(0,2.65f,6);sunD=norm(v3(-.75f,.22f,.35f));sunC=v3(1.4f,.6f,.5f);fogC=v3(.35f,.1f,.2f);ambU=v3(.3f,.2f,.5f);ambD=v3(.3f,.12f,.2f);
    V C[5]={v3(1.f,.06f,.20f),v3(.04f,.42f,1.f),v3(.06f,.95f,.35f),v3(1.f,.55f,.05f),v3(.62f,.14f,1.f)};
    float a[][5]={{-1.35f,.62f,1.3f,.50f,0},{1.48f,.35f,1.9f,.62f,1},{-.55f,.02f,.9f,.26f,2},{.55f,.10f,.4f,.19f,3},{-2.3f,2.1f,4.6f,.50f,4},{2.5f,2.6f,5.6f,.42f,2},{1.05f,1.55f,3.8f,.22f,0},{-1.25f,1.75f,3.4f,.15f,3},{-.3f,.95f,5.5f,.30f,1},{2.05f,3.9f,6.f,.24f,4},{-2.2f,4.6f,6.6f,.28f,1}};
    for(int i=0;i<11;i++)add_(a[i][0],a[i][2],3,a[i][3],0,0,0,C[(int)a[i][4]],a[i][1]);}}
int main(int c,char**v){S=atoi(v[1]);float sc=c>3?atof(v[3]):1;int w=W_*sc,h=H_*sc,A=c>4?atoi(v[4]):2;setup();float*o=malloc(sizeof(float)*w*h*4);V f=norm(sub(tgt,cam)),r=norm(cross(v3(0,1,0),f)),u=cross(f,r);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){V s=v3(0,0,0);float ds=0;for(int k=0;k<A*A;k++){float x=((i+(k%A+.5f)/A)/w*2-1),y=-((j+(k/A+.5f)/A)/h*2-1);V d=norm(add(mul(f,foc*2.05f),add(mul(r,x),mul(u,y*(float)h/w))));float de;V q=trace(cam,d,&de);float m=fmaxf(q.x,fmaxf(q.y,q.z));if(m>9)q=mul(q,9/m);s=add(s,q);ds+=de;}
    float*p=o+4*(j*w+i);p[0]=s.x/(A*A);p[1]=s.y/(A*A);p[2]=s.z/(A*A);p[3]=ds/(A*A);}
  FILE*F=fopen(v[2],"wb");fwrite(o,4,w*h*4,F);fclose(F);return 0;}
