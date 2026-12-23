// SDF ile ışın yürütülen parçalar: fırlatıcı, bekçiler, zırhlar, ikonlar
#include "common.h"
#include <omp.h>
typedef struct{float d;int m;}H;
static inline H un(H a,H b){return a.d<b.d?a:b;}
static inline float tor(V p,float R,float r){float q=hypotf(p.x,p.y)-R;return hypotf(q,p.z)-r;} // z ekseni
static inline float rbox(V p,V b,float r){V q=v3(fabsf(p.x)-b.x+r,fabsf(p.y)-b.y+r,fabsf(p.z)-b.z+r);return len(v3(fmaxf(q.x,0),fmaxf(q.y,0),fmaxf(q.z,0)))+fminf(fmaxf(q.x,fmaxf(q.y,q.z)),0)-r;}
static inline float cyl(V p,float r,float h,float e){float dx=hypotf(p.x,p.y)-r+e,dz=fabsf(p.z)-h+e;return fminf(fmaxf(dx,dz),0)+hypotf(fmaxf(dx,0),fmaxf(dz,0))-e;}
static inline float smin(float a,float b,float k){float h=sat(.5f+.5f*(b-a)/k);return mixf(b,a,h)-k*h*(1-h);}
static inline V rep(V p,int n,float off){float a=atan2f(p.y,p.x)+off,s=2*(float)M_PI/n;a=a-s*roundf(a/s);float l=hypotf(p.x,p.y);return v3(l*cosf(a),l*sinf(a),p.z);}
static float star2(float x,float y,float r,float m){int n=5;float a=atan2f(x,y),l=hypotf(x,y),s=2*(float)M_PI/n;a=fabsf(a-s*roundf(a/s));float px=l*cosf(a),py=l*sinf(a);float bx=r*m*cosf(s/2),by=r*m*sinf(s/2);float ex=bx-r,ey=by,L=hypotf(ex,ey);return ((px-r)*ey-(py)*ex)/L;}
static float ext(float d2,float z,float h,float e){float a=d2+e,b=fabsf(z)-h+e;return fminf(fmaxf(a,b),0)+hypotf(fmaxf(a,0),fmaxf(b,0))-e;}
enum{BASE,RING,BOSS,LID,CRY1,CRY2,ICE,STAR,STARX,COIN,GIFT,LOCK,CUP,GEAR,MAP,FLAG,PAL,PLAY};
static int K,W;static V A1,A2; // vurgu renkleri
// malzemeler: 0 koyu metal,1 vurgu metal,2 ışıyan,3 altın,4 kırmızı cila,5 cam/kristal,6 koyu lastik,7 gümüş,8 göz akı,9 kabuk (dünya),10 mavi cila,11 beyaz
static H map(V p){H h={9,0};
  switch(K){
   case BASE:{ // sabit yuva
     h=un(h,(H){tor(p,.78f,.085f),0});V q=rep(p,12,0);h=un(h,(H){rbox(sub(q,v3(.78f,0,.06f)),v3(.035f,.05f,.06f),.015f),2});
     q=rep(p,4,(float)M_PI/4);h=un(h,(H){rbox(sub(q,v3(.86f,0,0)),v3(.10f,.13f,.10f),.04f),1});
     h=un(h,(H){cyl(add(p,v3(0,0,.22f)),.74f,.06f,.03f),6});h=un(h,(H){tor(add(p,v3(0,0,.12f)),.60f,.02f),2});break;}
   case RING:{ // +x yönüne bakan dönen beşik
     float t=tor(p,.50f,.075f);h=un(h,(H){t,1});h=un(h,(H){tor(add(p,v3(0,0,-.075f)),.50f,.022f),2});
     V q=v3(p.x,fabsf(p.y),p.z);V a=rotz(sub(q,v3(.70f,.27f,0)),-.20f);float arm=rbox(a,v3(.30f-.0f,.075f-.05f*sat(a.x+.1f),.085f),.035f);h=un(h,(H){arm,0});
     V b=rotz(sub(q,v3(.72f,.27f,.085f)),-.20f);h=un(h,(H){rbox(b,v3(.20f,.018f,.02f),.012f),2});
     h=un(h,(H){rbox(sub(p,v3(-.60f,0,0)),v3(.10f,.20f,.10f),.05f),0});h=un(h,(H){rbox(sub(p,v3(-.62f,0,.10f)),v3(.045f,.12f,.02f),.012f),2});
     q=rep(p,6,(float)M_PI/6);h=un(h,(H){len(sub(q,v3(.50f,0,.075f)))-.045f,7});break;}
   case BOSS:{float r=len(p);
     float body=r-.60f;float cut=len(sub(p,v3(0,0,.62f)))-.40f;h=un(h,(H){fmaxf(body,-cut),9});
     h=un(h,(H){tor(sub(p,v3(0,0,.50f)),.36f,.05f),1});h=un(h,(H){len(sub(p,v3(0,0,.10f)))-.47f,8});
     if(W==1){for(int k=0;k<2;k++){V q=rep(p,8,k*(float)M_PI/8);V c=sub(q,v3(.70f+.03f*k,0,-.10f-.12f*k));c=roty(c,-.35f);float d=len(v3(c.x/.24f,c.y/.15f,c.z/.07f));d=(d-1)*.07f;h=un(h,(H){d,k?4:9});}}
     else if(W==2){V q=rep(p,7,0);V c=roty(sub(q,v3(.60f,0,-.05f)),-.15f);float a=atan2f(c.y,c.z);a=a-1.0472f*roundf(a/1.0472f);float l=hypotf(c.y,c.z)*cosf(a);float s=fmaxf(l-.13f*sat((.36f-c.x)/.22f),fmaxf(-c.x-.2f,c.x-.355f));h=un(h,(H){s*.8f,5});}
     else if(W==3){V q=rep(p,3,(float)M_PI/2+(float)M_PI/3);(void)q;for(int s=-1;s<=1;s+=2){V c=sub(p,v3(s*.42f,.50f,.0f));c=rotz(c,s*.55f);float t=sat((c.y+.1f)/.45f);float d=hypotf(c.x-s*.10f*t*t*2,c.z)-.13f*(1-t)-.01f;d=fmaxf(d,fmaxf(-c.y-.15f,c.y-.38f));h=un(h,(H){d*.6f,1});}
        V b=v3(p.x,p.y-.24f-.10f*fabsf(p.x),p.z-.50f);h=un(h,(H){rbox(b,v3(.42f,.07f,.14f),.05f),9});}
     else if(W==4){V q=rep(p,6,(float)M_PI/6);V c=sub(q,v3(.66f,0,0));float l=fmaxf(fabsf(c.y)*.9f+fabsf(c.z)*.9f-.10f*sat((.32f-c.x)/.3f),fmaxf(-c.x-.15f,c.x-.315f));h=un(h,(H){l*.65f,5});q=rep(p,6,0);h=un(h,(H){rbox(sub(q,v3(.60f,0,.0f)),v3(.12f,.05f,.05f),.02f),7});}
     else{h=un(h,(H){tor(rotx(p,1.15f),.84f,.035f),2});h=un(h,(H){tor(rotx(roty(p,.9f),.9f),.76f,.028f),1});V q=rep(rotx(p,1.15f),5,0);h=un(h,(H){len(sub(q,v3(.84f,0,0)))-.075f,7});}
     break;}
   case CRY1:case CRY2:{float a=atan2f(p.y,p.x)+(float)M_PI/6;a=a-1.0472f*roundf(a/1.0472f);float l=hypotf(p.x,p.y)*cosf(a);float s=fmaxf(l-.86f,fabsf(p.z)-.3f);float in=l-.66f;s=fmaxf(s,-in);float bev=(l-.86f)*.7f+(fabsf(p.z))*.7f-.10f;s=fmaxf(s,bev);h=un(h,(H){s*.8f,5});
     V q=rep(p,6,0);h=un(h,(H){len(sub(q,v3(.86f,0,.10f)))-.085f,7});break;}
   case ICE:{float r=len(p);float d=r-.86f-.05f*fbm(mul(p,3.2f),3)*2+.05f;for(int i=0;i<5;i++){float a=-1.0f-.38f*i+.12f;(void)a;V c=v3(-.52f+.26f*i,-.78f+.10f*fabsf(i-2.f),.30f);V q=sub(p,c);float t=sat((-q.y)/(.16f+.10f*(i%2)));float k=hypotf(q.x,q.z)-.085f*(1-t);k=fmaxf(k,fmaxf(q.y-.05f,-q.y-.15f-.10f*(i%2)));d=smin(d,k,.06f);}h=un(h,(H){d*.8f,5});break;}
   case STAR:case STARX:{float d=star2(p.x,p.y,.92f,.52f)-.10f;float in=star2(p.x,p.y,.66f,.52f)-.04f;float s=ext(d,p.z,.20f,.10f);s=smin(s,ext(in,p.z-.12f,.16f,.09f),.03f);h=un(h,(H){s*.8f,K==STAR?3:0});break;}
   case COIN:{V q=roty(rotx(p,-.18f),.42f);float s=cyl(q,.82f,.13f,.04f);s=fmaxf(s,-cyl(sub(q,v3(0,0,.16f)),.66f,.08f,.02f));h=un(h,(H){s,3});h=un(h,(H){ext(star2(q.x,q.y,.46f,.52f)-.05f,q.z-.05f,.10f,.03f)*.8f,3});V r=rep(q,28,0);h=un(h,(H){rbox(sub(r,v3(.82f,0,0)),v3(.02f,.035f,.11f),.01f),3});break;}
   case GIFT:{V q=roty(rotx(p,-.45f),.6f);h=un(h,(H){rbox(add(q,v3(0,.22f,0)),v3(.56f,.44f,.56f),.05f),4});h=un(h,(H){rbox(sub(q,v3(0,.26f,0)),v3(.63f,.11f,.63f),.04f),4});h=un(h,(H){rbox(q,v3(.12f,.68f,.60f),.03f),3});h=un(h,(H){rbox(q,v3(.60f,.68f,.12f),.03f),3});h.d=fmaxf(h.d,q.y-.39f);
      for(int s=-1;s<=1;s+=2){V c=rotz(sub(q,v3(s*.22f,.55f,0)),s*.5f);V e=v3(c.x/1.35f,c.y,c.z);float t=hypotf(hypotf(e.x,e.y)-.16f,e.z*.8f)-.065f;h=un(h,(H){t,3});}h=un(h,(H){len(sub(q,v3(0,.45f,0)))-.10f,3});break;}
   case LOCK:{h=un(h,(H){rbox(add(p,v3(0,.25f,0)),v3(.56f,.46f,.24f),.12f),3});V q=sub(p,v3(0,.24f,0));float t=q.y>0?hypotf(hypotf(q.x,q.y)-.34f,q.z)-.10f:hypotf(fabsf(q.x)-.34f,q.z)-.10f;t=fmaxf(t,-q.y-.2f);h=un(h,(H){t,7});V k=sub(p,v3(0,-.18f,.24f));h=un(h,(H){cyl(k,.11f,.03f,.01f),6});h=un(h,(H){rbox(add(k,v3(0,.16f,0)),v3(.045f,.14f,.03f),.01f),6});break;}
   case CUP:{float l=hypotf(p.x,p.z);float y=p.y;float r=y>.0f?.36f+.22f*sst(-.0f,.75f,y):.36f*sqrtf(sat(1-(y*y)/.14f));float s=fmaxf(l-r,fmaxf(y-.76f,-y-.36f))*.75f;s=fmaxf(s,-fmaxf(l-r+.07f,.1f-y)*.8f);h=un(h,(H){s,3});h=un(h,(H){fabsf(y-.76f)<.3f?hypotf(l-.56f,y-.74f)-.055f:9,3});V q=v3(fabsf(p.x)-.62f,p.y-.40f,p.z);h=un(h,(H){hypotf(hypotf(q.x,q.y*.8f)-.20f,q.z)-.055f,3});h=un(h,(H){fmaxf(l-.08f,fabsf(y+.42f)-.18f),3});h=un(h,(H){rbox(add(p,v3(0,.72f,0)),v3(.40f,.13f,.30f),.05f),6});h=un(h,(H){ext(star2(p.x,p.y-.36f,.24f,.52f)-.02f,p.z-.52f,.07f,.02f),11});break;}
   case GEAR:{V q=roty(rotx(p,-.25f),.3f);V r=rep(q,8,0);float s=smin(cyl(q,.62f,.17f,.05f),rbox(sub(r,v3(.70f,0,0)),v3(.17f,.15f,.16f),.05f),.05f);s=fmaxf(s,-cyl(q,.28f,.5f,.02f));h=un(h,(H){s,7});h=un(h,(H){tor(sub(q,v3(0,0,.15f)),.44f,.035f),2});break;}
   case MAP:{V q=rotx(p,-.35f);float r=len(q)-.62f;h=un(h,(H){r,10});h=un(h,(H){tor(rotx(q,1.15f),.90f,.055f),3});V s=rotx(q,1.15f);h=un(h,(H){len(sub(s,v3(.63f,.63f,0)))-.13f,4});break;}
   case FLAG:{float b=9,g=9;float c[3][5]={{0,-.62f,1.50f,.40f,.14f},{-.34f,-.50f,.95f,.24f,-.12f},{.34f,-.52f,1.05f,.25f,.12f}};
      for(int i=0;i<3;i++){float y=p.y-c[i][1],t=sat(y/c[i][2]);float w=c[i][3]*sinf(powf(t,.55f)*(float)M_PI);float d=(hypotf(p.x-c[i][0]-c[i][4]*sinf(t*4.2f)*1.2f,p.z*1.1f)-w)*.55f;d=fmaxf(d,fmaxf(-y-.02f,y-c[i][2]));b=smin(b,d,.07f);}
      h=un(h,(H){b,12});float y=p.y+.56f,t=sat(y/.85f);float w=.25f*sinf(powf(t,.55f)*(float)M_PI);g=(hypotf(p.x-.05f*sinf(t*5),p.z-.34f)-w)*.55f;g=fmaxf(g,fmaxf(-y,y-.85f));h=un(h,(H){g,13});break;}
   case PAL:{V q=roty(rotx(p,-.5f),.25f);float s=cyl(v3(q.x,q.y*1.18f,q.z),.86f,.10f,.05f);s=fmaxf(s,-cyl(sub(q,v3(.34f,-.36f,0)),.15f,.5f,.02f));h=un(h,(H){s*.85f,11});float a[5][2]={{-.48f,-.18f},{-.44f,.24f},{-.06f,.42f},{.36f,.30f},{-.10f,-.40f}};int m[5]={4,3,10,2,5};for(int i=0;i<5;i++){V c=sub(q,v3(a[i][0],a[i][1],.12f));c.z*=1.6f;h=un(h,(H){(len(c)-.155f)*.7f,m[i]});}break;}
   case PLAY:{float x=p.x+.08f;float d=fmaxf(-x-.42f,fabsf(p.y)*.866f+x*.5f-.40f)-.12f;h=un(h,(H){ext(d,p.z,.24f,.13f),11});break;}
  }
  return h;}
static float dmap(V p){return map(p).d;}
static float bx(V d,V c,float a,float b,float s){c=norm(c);V u=norm(cross(v3(0,1,0),c)),w=cross(c,u);float k=dot(d,c);if(k<=0)return 0;V q=sub(mul(d,1/k),c);return (1-sst(a-s,a+s,fabsf(dot(q,u))))*(1-sst(b-s,b+s,fabsf(dot(q,w))));}
static V env(V d){float k=bx(d,v3(-.6f,.8f,.55f),.5f,.35f,.12f)*4.2f+bx(d,v3(.95f,.1f,.35f),.14f,.7f,.1f)*1.8f+bx(d,v3(-.2f,-.7f,.6f),.7f,.15f,.12f)*.5f;V s=mix(v3(.03f,.04f,.10f),v3(.42f,.52f,.80f),sst(-.4f,1,d.y));return add(s,v3(k,k,k));}
static V eye(V p,V n,V*emi){ // göz: iris +z, merkez (0,0,.10)
  float l=hypotf(p.x,p.y),a=atan2f(p.y,p.x);float ir=1-sst(.235f,.25f,l);float pu;if(W==2||W==5)pu=1-sst(.055f,.07f,hypotf(p.x*(W==2?2.0f:1),p.y*(W==2?.55f:1)));else pu=1-sst(.085f,.10f,l);
  float fib=.55f+.45f*sinf(a*34+6*ns(v3(a*5,l*20,1)));V c=mix(v3(.86f,.88f,.95f),v3(.25f,.2f,.35f),sst(.28f,.47f,l));
  V i=mix(A2,A1,sst(.08f,.23f,l));*emi=mul(i,ir*(1-pu)*(.55f+.75f*fib)*1.4f);c=mix(c,mul(i,.4f),ir);c=mix(c,v3(.004f,.003f,.01f),pu);return c;}
static V shade(V p,V rd,int m,float*al){float e=.0015f;V n=norm(v3(dmap(add(p,v3(e,0,0)))-dmap(sub(p,v3(e,0,0))),dmap(add(p,v3(0,e,0)))-dmap(sub(p,v3(0,e,0))),dmap(add(p,v3(0,0,e)))-dmap(sub(p,v3(0,0,e)))));
  float ao=1;for(int i=1;i<=5;i++){float h=.035f*i;ao-=(h-dmap(add(p,mul(n,h))))*1.5f/(i*.6f+.6f);}ao=cl(ao,.18f,1);
  V L=norm(v3(-.55f,.75f,.65f));float sh=1;{float t=.03f;for(int i=0;i<26&&t<1.6f;i++){float d=dmap(add(p,mul(L,t)));if(d<.002f){sh=0;break;}sh=fminf(sh,9*d/t);t+=cl(d,.015f,.12f);}}sh=.18f+.82f*sat(sh);
  float df=sat(dot(n,L))*sh,fr=powf(1-sat(-dot(n,rd)),4);V r=env(refl(rd,n));V al1=v3(.1f,.1f,.1f),F0=v3(.04f,.04f,.04f),em=v3(0,0,0);float sp=1,metal=0;
  switch(m){
   case 0:al1=hexc(0x2a3350);F0=v3(.16f,.19f,.28f);metal=.5f;break;
   case 1:al1=mul(A1,.55f);F0=mul(A1,.75f);metal=.6f;break;
   case 2:em=mul(mix(A1,v3(1,1,1),.35f),2.1f);al1=A1;break;
   case 3:al1=hexc(0xffa812);F0=hexc(0xffd050);metal=.45f;em=mul(hexc(0xff9a00),.16f);break;
   case 4:al1=W&&K==BOSS?mul(A2,.9f):hexc(0xf01838);F0=v3(.06f,.05f,.05f);break;
   case 5:{V c=A1;if(K==CRY1||K==CRY2)c=hexc(0xa8dcff);if(K==ICE)c=hexc(0x5cc4ff);if(K==PAL)c=hexc(0x9a2cff);
      al1=mul(c,.55f);em=mul(c,.18f+.5f*powf(sat(1+dot(n,rd)),1.5f)+.25f*sat(-dot(n,L)));F0=v3(.10f,.12f,.16f);break;}
   case 6:al1=hexc(0x10142a);F0=v3(.05f,.05f,.07f);break;
   case 7:al1=hexc(0x8f9bbb);F0=v3(.55f,.60f,.70f);metal=.5f;break;
   case 8:al1=eye(p,n,&em);F0=v3(.07f,.07f,.07f);if(p.z<.2f){al1=v3(.02f,.02f,.04f);}break;
   case 9:{ // dünya kabukları
      if(W==1){float f=fbm(mul(p,5),4);al1=mix(hexc(0x0c5a34),hexc(0x35d07a),f);float ed;voro(mul(p,3.2f),&ed);em=mul(A1,(1-sst(0,.07f,ed))*.7f);}
      else if(W==2){float ed;voro(mul(p,3.0f),&ed);al1=mix(hexc(0x3a0f86),hexc(0x8d4bff),fbm(mul(p,3),3));F0=v3(.2f,.18f,.3f);em=mul(A2,(1-sst(0,.045f,ed))*.9f);}
      else if(W==3){float ed;voro(add(mul(p,3.6f),v3(3,1,2)),&ed);al1=mix(hexc(0x1a1214),hexc(0x57403a),fbm(mul(p,7),4));em=mul(mix(hexc(0xff3a00),hexc(0xffc040),1-sst(0,.05f,ed)),(1-sst(0,.13f,ed))*2.0f);}
      else if(W==4){float f=fbm(mul(p,4),4);al1=mix(hexc(0x4aa8e8),hexc(0xeefaff),f);F0=v3(.12f,.15f,.2f);em=mul(hexc(0x2a8cff),.12f);}
      else{float f=fbm(mul(p,4),4);al1=mix(hexc(0x0a0618),hexc(0x38185e),f);float s=fabsf(sinf(p.y*16+fbm(mul(p,2),3)*7));em=mul(A1,(1-sst(0,.10f,s))*1.0f);F0=v3(.12f,.08f,.18f);}break;}
   case 10:{float f=fbm(v3(p.x*2,p.y*5,p.z*2),4);al1=mix(hexc(0x0046d8),hexc(0x20c8ff),f*1.2f);em=mul(hexc(0x0a50ff),.10f);break;}
   case 12:al1=mix(hexc(0xff2a10),hexc(0xff9a10),sat(.6f-p.y*.6f));em=mul(al1,.45f);break;
   case 13:al1=hexc(0xffd21c);em=mul(al1,.6f);break;
   case 11:al1=hexc(0xe9eefc);break;}
  V c=mulv(al1,add(mul(v3(1.f,.96f,.90f),df*2.1f*(1-metal*.45f)),mul(add(v3(.16f,.20f,.36f),mul(v3(.30f,.34f,.5f),sat(n.y*.5f+.5f))),ao)));
  V F=add(F0,mul(sub(v3(1,1,1),F0),fr*.8f));c=add(c,mul(mulv(r,F),sp*mixf(ao,1,.3f)*.9f));c=add(c,em);
  float hs=powf(sat(dot(refl(rd,n),L)),60)*sh;c=add(c,mul(mix(v3(1,1,1),F0,metal*.6f),hs*1.6f));
  *al=1;if(m==5&&(K==CRY1||K==CRY2||K==ICE)){float g=(c.x+c.y+c.z)/3;*al=K==ICE?sat(.40f+fr*.7f+g*.25f):sat(.62f+fr*.4f+g*.3f);}
  return c;}
static void render(const char*fn,int n,float ext_,int kind,int w,unsigned c1,unsigned c2){K=kind;W=w;A1=hexc(c1);A2=hexc(c2);unsigned char*o=malloc(n*n*4);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<n;j++)for(int i=0;i<n;i++){const int A=3;V s=v3(0,0,0);float a=0;
   for(int k=0;k<A*A;k++){float x=((i+(k%A+.5f)/A)/n*2-1)*ext_,y=-((j+(k/A+.5f)/A)/n*2-1)*ext_;V ro=v3(x,y,2),rd=v3(0,0,-1);float t=0;H h;int hit=0;for(int q=0;q<120&&t<4;q++){h=map(add(ro,mul(rd,t)));if(h.d<.0012f){hit=1;break;}t+=h.d*.9f;}
     if(hit){float al;V p=add(ro,mul(rd,t));V c=shade(p,rd,h.m,&al);
       if(K==CRY2){float ed;voro(v3(p.x*2.1f+3,p.y*2.1f,1),&ed);float cr=1-sst(.02f,.05f,ed);c=mix(c,v3(.01f,.03f,.10f),cr*.85f);al=mixf(al,.95f,cr);}
       if(K==STARX){c=mul(c,.75f);}
       float L=dot(c,v3(.3f,.59f,.11f));c=mix(v3(L,L,L),c,1.2f);c=v3(fmaxf(c.x,0),fmaxf(c.y,0),fmaxf(c.z,0));c=aces(mul(c,.95f));s=add(s,mul(c,al));a+=al;}
     else if(K==CRY1||K==CRY2){float a6=atan2f(y,x)+(float)M_PI/6;a6-=1.0472f*roundf(a6/1.0472f);if(hypotf(x,y)*cosf(a6)<.7f){float g=.10f;V c=v3(.6f,.85f,1);if(K==CRY2){float ed;voro(v3(x*2.1f+3,y*2.1f,1),&ed);float cr=1-sst(.012f,.035f,ed);g=mixf(g,.9f,cr);c=mix(c,v3(1,1,1),cr);}s=add(s,mul(c,g));a+=g;}}
   }
   unsigned char*p=o+4*(j*n+i);if(a>0){p[0]=b8(s.x/a);p[1]=b8(s.y/a);p[2]=b8(s.z/a);}else p[0]=p[1]=p[2]=0;p[3]=(unsigned char)(sat(a/(A*A))*255+.5f);}
  FILE*f=fopen(fn,"wb");fwrite(o,1,n*n*4,f);fclose(f);free(o);}
int main(int c,char**v){char f[256];const char*D=v[1];
  struct{const char*n;unsigned a,b;}S[5]={{"apex_pulse",0x18b4ff,0x0a6cff},{"nebula_ring",0xb45cff,0x7a1cff},{"solar_forge",0xffa51c,0xff5a10},{"cryo_prism",0x6af0ff,0x5a6cff},{"void_sovereign",0xff3a6e,0xffb020}};
  for(int i=0;i<5;i++){sprintf(f,"%s/p256_base_%s.rgba",D,S[i].n);render(f,256,1.08f,BASE,0,S[i].a,S[i].b);sprintf(f,"%s/p256_ring_%s.rgba",D,S[i].n);render(f,256,1.08f,RING,0,S[i].a,S[i].b);}
  unsigned B[5][2]={{0x20ff8c,0xfff04a},{0xc060ff,0x40d8ff},{0xff6a10,0xffe04a},{0x30b8ff,0xb8f4ff},{0xff3aa8,0xffd0ff}};
  for(int i=0;i<5;i++){sprintf(f,"%s/p384_boss_%d.rgba",D,i+1);render(f,384,1.12f,BOSS,i+1,B[i][0],B[i][1]);}
  struct{const char*n;int k;}I[]={{"crystal",CRY1},{"cracked",CRY2},{"ice",ICE}};for(int i=0;i<3;i++){sprintf(f,"%s/p192_%s.rgba",D,I[i].n);render(f,192,1.25f,I[i].k,0,0x8fd8ff,0xffffff);}
  struct{const char*n;int k;}J[]={{"star",STAR},{"star_off",STARX},{"coin",COIN},{"gift",GIFT},{"lock",LOCK},{"cup",CUP},{"gear",GEAR},{"map",MAP},{"flame",FLAG},{"palette",PAL},{"play",PLAY}};
  for(int i=0;i<11;i++){sprintf(f,"%s/p160_ic_%s.rgba",D,J[i].n);render(f,160,1.20f,J[i].k,0,0x22c4ff,0x0a6cff);}
  return 0;}
