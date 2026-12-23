// Baloncuk küreleri: cam kabuk + hacimsel iç dünya (6 renk x 4 kaplama + özeller)
#include "common.h"
#define N 192
#define R 0.80f   // küre yarıçapı / yarım tuval
typedef struct{V deep,main,hot,rim;}Pal;
static Pal P[6];
// Stüdyo ortam ışığı: sol üst softbox, sağ şerit, alttan soğuk sekme
static float box(V d,V c,V u,V w,float a,float b,float s){float k=dot(d,c);if(k<=0)return 0;V q=sub(mul(d,1/k),c);float x=fabsf(dot(q,u)),y=fabsf(dot(q,w));return (1-sst(a-s,a+s,x))*(1-sst(b-s,b+s,y));}
static V envk(V d,float key){V c=norm(v3(-.62f,.78f,.62f)),u=norm(cross(v3(0,1,0),c)),w=cross(c,u);
  float k=box(d,c,u,w,.46f,.34f,.05f)*7.5f*key;
  V c2=norm(v3(.95f,.12f,.25f));V u2=norm(cross(v3(0,1,0),c2)),w2=cross(c2,u2);k+=box(d,c2,u2,w2,.10f,.62f,.08f)*1.6f;
  V col=v3(k,k,k*1.02f);float g=sst(-.2f,-1.f,d.y);col=add(col,mul(v3(.25f,.45f,.9f),g*.55f));
  float sky=sst(-.1f,1.f,d.y);return add(col,mul(v3(.55f,.65f,.9f),sky*.22f));}
static V env(V d){return envk(d,1);}
static float sdBolt(float x,float y){ // şimşek silueti
  float pts[7][2]={{.13f,.62f},{-.34f,-.04f},{-.03f,-.04f},{-.15f,-.62f},{.34f,.10f},{.04f,.10f},{.13f,.62f}};int in=0;float d=9;
  for(int i=0;i<6;i++){float ax=pts[i][0],ay=pts[i][1],bx=pts[i+1][0],by=pts[i+1][1];float px=x-ax,py=y-ay,ex=bx-ax,ey=by-ay;float h=sat((px*ex+py*ey)/(ex*ex+ey*ey));float q=hypotf(px-ex*h,py-ey*h);if(q<d)d=q;
    if((ay>y)!=(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)in=!in;}return in?-d:d;}
static float starf(float x,float y,int n,float r,float m){float a=atan2f(x,y),l=hypotf(x,y),s=2*(float)M_PI/n;a=fabsf(a-s*roundf(a/s));float px=l*cosf(a),py=l*sinf(a);float ax=r,ay=0,bx=r*m*cosf(s/2),by=r*m*sinf(s/2);float ex=bx-ax,ey=by-ay,nx=ey,ny=-ex,L=hypotf(nx,ny);return ((px-ax)*nx+(py-ay)*ny)/L;}
// iç hacim: yoğunluk + ışıma. t: renk türü
static V vol(int t,V p,float*den){float r=len(p);Pal c=P[t];float f,g;V q;
  switch(t){
   case 0:{q=v3(p.x*2.2f,p.y*2.2f-1,p.z*2.2f);float w=fbm(add(q,v3(3,1,2)),3);f=fbm(v3(q.x+w*2.4f,q.y*1.2f+w*1.2f,q.z),4);g=sst(.44f,.70f,f);break;}               // alev
   case 1:{float a=r*3.2f;q=rotz(p,a*1.1f);f=fbm(v3(q.x*2.f,q.y*5.f,q.z*2.f+5),4);g=sst(.42f,.68f,f);break;}                                       // girdap
   case 2:{float e;voro(v3(p.x*2.6f+4,p.y*2.6f,p.z*2.6f+2),&e);g=1-sst(.02f,.20f,e);g=g*.9f+.1f*fbm(mul(p,4),3);break;}                               // damar
   case 3:{float e;float d=voro(mul(add(p,v3(5,3,1)),3.4f),&e);g=sst(.75f,.15f,d)*.75f+sst(.6f,.0f,r)*.7f;break;}                                   // güneş tanesi
   case 4:{V s=rotx(p,.9f);float a=atan2f(s.y,s.x),l=hypotf(s.x,s.y);float arm=.5f+.5f*cosf(2*a-l*9.f);g=arm*sst(.36f,.0f,fabsf(s.z))*sst(.95f,.2f,l)*1.15f+sst(.32f,0,r)*1.2f;break;} // galaksi
   default:{q=rotz(p,.5f);f=sinf(q.y*9.f+fbm(mul(q,2.2f),3)*7.f)*.5f+.5f;g=f*.55f+.15f;}                                                          // sedef
  }
  *den=.9f+g*1.6f;V e=mix(c.deep,c.main,sat(.35f+.75f*g));e=add(e,mul(c.hot,g*g*.95f));
  if(t==5){float h=p.x*1.2f+p.y*2.f+p.z;e=mulv(e,v3(.86f+.16f*sinf(h*3),.86f+.14f*sinf(h*3+2.1f),.92f+.14f*sinf(h*3+4.2f)));}
  return e;}
enum{GLOSS,FACET,NEON,EMBER,STONE,PRISM,NOVA,BOLT,FIRE,CORE,SHIFT,SCOPE};
static V facet(V n){static V d[64];static int c=0;
  #pragma omp critical
  if(!c){for(int i=0;i<26;i++){float y=1-2*(i+.5f)/26,r=sqrtf(1-y*y),a=i*2.39996f;d[i]=v3(cosf(a)*r,y,sinf(a)*r);}c=26;}
  float b=-9;V o=n;for(int i=0;i<26;i++){float k=dot(n,d[i]);if(k>b){b=k;o=d[i];}}return o;}
static int shade(float x,float y,int kind,int t,V*out,float*al){
  float r2=x*x+y*y;if(r2>1)return 0;V n=v3(x,y,sqrtf(1-r2)),I=v3(0,0,-1);Pal c=P[t];
  V gn=n;if(kind==FACET){V f=facet(n);gn=norm(add(mul(f,.95f),mul(n,.05f)));}
  if(kind==STONE){V p=mul(n,2.1f);float e=.02f;
    #define HH(q) (fbm(q,5)*.9f - 1.1f*sst(.42f,.12f,voro(mul(q,.85f),0)))
    float b=HH(p);V g=v3(HH(add(p,v3(e,0,0)))-b,HH(add(p,v3(0,e,0)))-b,HH(add(p,v3(0,0,e)))-b);gn=norm(sub(n,mul(g,.34f/e*.5f)));
    float dl=sat(dot(gn,norm(v3(-.6f,.75f,.6f)))),ao=sst(-.7f,.4f,b);V al2=mix(hexc(0x23283a),hexc(0x6d7690),sst(-.2f,.6f,b));
    V col=mulv(al2,add(mul(v3(1.f,.95f,.88f),dl*2.0f*ao),v3(.12f,.14f,.22f)));float fr=powf(1-n.z,3);col=add(col,mul(v3(.35f,.5f,1.f),fr*.6f*sat(.5f-n.y*.5f+n.x*.4f)));
    float ed;voro(add(mul(n,1.25f),v3(7,2,4)),&ed);col=add(col,mul(v3(1.f,.33f,.06f),(1-sst(.0f,.055f,ed))*1.5f));*out=col;*al=1;return 1;}
  V col=v3(0,0,0);float trans=1;V rd=refr(I,gn,1/1.32f);V p=mul(n,.97f);
  float Lm=-2*dot(p,rd);int S=26;float dt=Lm/S;
  for(int i=0;i<S;i++){V q=add(p,mul(rd,dt*(i+.5f)));float rr=len(q),den;V e;
    if(kind==GLOSS||kind==FACET||kind==EMBER)e=vol(t,q,&den);
    else if(kind==NEON){float s=sst(.10f,.0f,fabsf(rr-.52f));float k=sst(.30f,.0f,rr);V w=rotx(q,1.1f);float rg=sst(.07f,0,fabsf(hypotf(w.x,w.y)-.74f))*sst(.07f,0,fabsf(w.z));den=.35f+s*2.6f+k*3+rg*5;e=add(mul(c.deep,.25f),add(mul(c.main,s*1.7f+rg*2.6f),mul(c.hot,k*2.8f+rg*1.2f)));}
    else if(kind==PRISM){float h=atan2f(q.y,q.x)+len(q)*1.6f;den=1.1f;e=v3(.55f+.55f*sinf(h),.55f+.55f*sinf(h+2.09f),.55f+.55f*sinf(h+4.19f));e=mulv(e,mul(e,1.35f));e=add(e,mul(v3(1,1,1),sst(.4f,0,rr)*1.4f));}
    else if(kind==FIRE){float w=fbm(mul(add(q,v3(2,5,1)),2.6f),4);float f=fbm(v3(q.x*3+w*3,q.y*2.4f-w*3,q.z*3),4);float g=sst(.40f,.70f,f);den=1.2f+g;e=add(mix(hexc(0x8c1200),hexc(0xff5a00),g),mul(hexc(0xffd23c),g*g*1.6f+sst(.55f,0,rr)*1.7f));}
    else if(kind==CORE){float sd=starf(q.x,q.y,5,.60f,.50f);float in=sst(.03f,-.03f,sd)*sst(.30f,.12f,fabsf(q.z));float gl=expf(-fmaxf(sd,0)*7);den=.35f+in*9;e=add(mul(hexc(0x1b4fd8),.30f),add(mul(hexc(0xffc21a),in*2.3f),mul(hexc(0xffe27a),gl*.55f)));}
    else if(kind==SHIFT){float a=atan2f(q.y,q.x)+rr*3.4f;float s=.5f+.5f*sinf(a*3);den=2.2f;e=mix(hexc(0x0a0620),c.main,s*s);e=add(e,mul(c.hot,s*s*s*.6f));float k=sst(.34f,.26f,rr);e=mix(e,v3(.01f,.0f,.03f),k);e=add(e,mul(c.hot,sst(.07f,0,fabsf(rr-.36f))*1.6f));}
    else{den=.55f;V b=kind==NOVA?hexc(0x8a0f2c):kind==BOLT?hexc(0x5a3a00):hexc(0x083a63);float w=fbm(mul(q,3),3);e=mul(b,.5f+w*.7f);
      float sd,gl;V hc,mc;
      if(kind==NOVA){sd=starf(q.x,q.y,8,.60f,.44f);hc=hexc(0xfff3b0);mc=hexc(0xff7a18);}
      else if(kind==BOLT){sd=sdBolt(q.x*1.02f,q.y*1.02f);hc=hexc(0xffffd8);mc=hexc(0xffc400);}
      else{float l=hypotf(q.x,q.y);sd=fabsf(l-.42f)-.06f;float cr=fmaxf(fminf(fabsf(q.x),fabsf(q.y))-.045f,fabsf(l-.42f)-.20f);sd=fminf(sd,cr);sd=fminf(sd,l-.10f);hc=hexc(0xe6fbff);mc=hexc(0x18b6ff);}
      float in=sst(.03f,-.02f,sd)*sst(.34f,.14f,fabsf(q.z));gl=expf(-fmaxf(sd,0)*8);den+=in*9;e=add(e,add(mul(hc,in*2.6f),mul(mc,gl*.7f)));}
    float a=1-expf(-den*dt*1.9f);
    // iç aydınlatma: sol üstten gelen ışık + alt karşı kostik
    float li=.55f+.55f*sat(dot(norm(add(q,v3(1e-4f,0,0))),norm(v3(-.5f,.7f,.5f)))*.5f+.5f);
    float ca=sst(.55f,1.15f,dot(q,norm(v3(.42f,-.72f,.35f)))+.35f);li+=ca*1.35f;
    col=add(col,mul(e,a*trans*li));trans*=1-a;}
  if(kind==EMBER){for(int k=0;k<2;k++){V w=k?roty(rotx(n,.55f),.5f):rotx(rotz(n,.6f),-.5f);float d=fabsf(w.y);float m=sst(.085f,.06f,d);if(m>0){float h=1-d/.085f;V nn=norm(add(n,mul(v3(0,w.y>0?1:-1,0),.7f*(1-h))));V e=env(refl(I,nn));float df=sat(dot(nn,norm(v3(-.5f,.7f,.6f))));V g=add(mul(hexc(0xb86a08),.35f+df*1.3f),mulv(e,hexc(0xffd070)));col=mix(col,g,m);}}}
  float fr=.035f+.965f*powf(1-sat(gn.z),4.2f);
  V e=envk(refl(I,gn),kind==FACET?1:0);col=mul(col,1-fr*.65f);if(kind==FACET){float fl=dot(gn,norm(v3(-.5f,.7f,.55f)));col=mul(col,.42f+1.05f*sst(-.35f,1.f,fl));}
  col=add(col,mul(e,fmaxf(fr,.05f)*(kind==FACET?1.9f:1.0f)));
  // net üst parlama (cam lens) — yumuşak geçişli
  if(kind!=FACET){float hx=(x+.36f)*.80f+(y-.46f)*.60f,hy=-(x+.36f)*.60f+(y-.46f)*.80f;float h=1-sst(.75f,1.05f,hypotf(hx/.34f,hy/.17f));col=add(col,mul(v3(1,1,1),h*(.60f+.35f*sat(hy*6+.5f))));
    float g=1-sst(.6f,1.1f,hypotf(x+.66f,y-.13f)/.07f);col=add(col,mul(v3(1,1,1),g*.7f));}
  // renkli kenar koyulaşması + arka ışık
  float ed=sst(.70f,1.f,sqrtf(r2));col=mul(col,1-ed*.62f);col=mul(col,1.12f-.42f*sst(.1f,1.15f,x*.62f+y*.55f+.25f*r2));col=add(col,mul(c.rim,sst(.86f,.985f,sqrtf(r2))*sat(-y*.8f+x*.35f+.1f)*1.25f));
  *out=col;*al=1;return 1;}
static void render(const char*fn,int kind,int t,float gain){static unsigned char o[N*N*4];
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<N;j++)for(int i=0;i<N;i++){V s=v3(0,0,0);float a=0;const int A=4;
    for(int k=0;k<A*A;k++){float x=((i+(k%A+.5f)/A)/N*2-1)/R,y=-((j+(k/A+.5f)/A)/N*2-1)/R;V c;float al;if(shade(x,y,kind,t,&c,&al)){c=mul(c,gain);{float L=dot(c,v3(.3f,.59f,.11f));c=mix(v3(L,L,L),c,1.32f);if(c.x<0)c.x=0;if(c.y<0)c.y=0;if(c.z<0)c.z=0;}c=aces(c);s=add(s,c);a+=1;}}
    unsigned char*p=o+4*(j*N+i);if(a>0){p[0]=b8(s.x/a);p[1]=b8(s.y/a);p[2]=b8(s.z/a);}else p[0]=p[1]=p[2]=0;p[3]=(unsigned char)(a/(A*A)*255+.5f);}
  FILE*f=fopen(fn,"wb");fwrite(o,1,sizeof o,f);fclose(f);}
int main(int c,char**v){char fn[256];const char*D=v[1];
  P[0]=(Pal){hexc(0x5c0014),hexc(0xff1540),hexc(0xffa060),hexc(0xff6a88)};
  P[1]=(Pal){hexc(0x04206e),hexc(0x0a78ff),hexc(0x8ff0ff),hexc(0x5cc8ff)};
  P[2]=(Pal){hexc(0x013d1c),hexc(0x0fc651),hexc(0xd4ff6a),hexc(0x7dffa8)};
  P[3]=(Pal){hexc(0x8a3a00),hexc(0xffa400),hexc(0xfff29a),hexc(0xffe07a)};
  P[4]=(Pal){hexc(0x2a0570),hexc(0x9a2cff),hexc(0xffb4ff),hexc(0xd59bff)};
  P[5]=(Pal){hexc(0x8d93b4),hexc(0xe6e8f6),hexc(0xffffff),hexc(0xffffff)};
  const char*cn[6]={"ruby","cyan","emerald","amber","violet","pearl"},*sn[4]={"cosmic_gloss","crystal_facet","neon_core","solar_ember"};
  for(int s=0;s<4;s++)for(int t=0;t<6;t++){sprintf(fn,"%s/orb_%s_%s.rgba",D,sn[s],cn[t]);render(fn,s,t,s==NEON?1.15f:t==5?.80f:t==4?1.15f:.82f);}
  for(int t=0;t<6;t++){sprintf(fn,"%s/orb_shift_%s.rgba",D,cn[t]);render(fn,SHIFT,t,.62f);}
  struct{const char*n;int k,t;}S[]={{"stone",STONE,0},{"prism",PRISM,5},{"nova",NOVA,0},{"lightning",BOLT,3},{"fireball",FIRE,3},{"core",CORE,1},{"precision",SCOPE,1}};
  for(int i=0;i<7;i++){sprintf(fn,"%s/orb_sp_%s.rgba",D,S[i].n);render(fn,S[i].k,S[i].t,S[i].k==STONE?1.25f:S[i].k==PRISM?.9f:.95f);}
  return 0;}
