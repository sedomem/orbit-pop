// ORBIT POP görsel üretimi: ortak vektör, gürültü ve ışık yardımcıları
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
typedef struct { float x,y,z; } V;
static inline V v3(float x,float y,float z){V r={x,y,z};return r;}
static inline V add(V a,V b){return v3(a.x+b.x,a.y+b.y,a.z+b.z);}
static inline V sub(V a,V b){return v3(a.x-b.x,a.y-b.y,a.z-b.z);}
static inline V mul(V a,float s){return v3(a.x*s,a.y*s,a.z*s);}
static inline V mulv(V a,V b){return v3(a.x*b.x,a.y*b.y,a.z*b.z);}
static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline float len(V a){return sqrtf(dot(a,a));}
static inline V norm(V a){return mul(a,1.f/(len(a)+1e-9f));}
static inline V cross(V a,V b){return v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static inline float sat(float x){return cl(x,0,1);}
static inline float mixf(float a,float b,float t){return a+(b-a)*t;}
static inline V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));}
static inline float sst(float a,float b,float x){float t=sat((x-a)/(b-a));return t*t*(3-2*t);}
static inline V refl(V i,V n){return sub(i,mul(n,2*dot(i,n)));}
static inline V refr(V i,V n,float e){float c=-dot(i,n),k=1-e*e*(1-c*c);if(k<0)return refl(i,n);return add(mul(i,e),mul(n,e*c-sqrtf(k)));}
static inline V hexc(unsigned h){ // sRGB -> doğrusal
  float r=((h>>16)&255)/255.f,g=((h>>8)&255)/255.f,b=(h&255)/255.f;return v3(powf(r,2.2f),powf(g,2.2f),powf(b,2.2f));}
static inline V rotx(V p,float a){float c=cosf(a),s=sinf(a);return v3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
static inline V roty(V p,float a){float c=cosf(a),s=sinf(a);return v3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}
static inline V rotz(V p,float a){float c=cosf(a),s=sinf(a);return v3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
static inline unsigned hu(int x,int y,int z){unsigned h=(unsigned)x*374761393u+(unsigned)y*668265263u+(unsigned)z*2147483647u*3u+(unsigned)z*1274126177u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static inline float h3(int x,int y,int z){return (hu(x,y,z)&0xffffff)/16777215.f;}
static inline float ns(V p){int x=(int)floorf(p.x),y=(int)floorf(p.y),z=(int)floorf(p.z);float fx=p.x-x,fy=p.y-y,fz=p.z-z;
  fx=fx*fx*(3-2*fx);fy=fy*fy*(3-2*fy);fz=fz*fz*(3-2*fz);
  float a=mixf(mixf(h3(x,y,z),h3(x+1,y,z),fx),mixf(h3(x,y+1,z),h3(x+1,y+1,z),fx),fy);
  float b=mixf(mixf(h3(x,y,z+1),h3(x+1,y,z+1),fx),mixf(h3(x,y+1,z+1),h3(x+1,y+1,z+1),fx),fy);return mixf(a,b,fz);}
static inline float fbm(V p,int o){float s=0,a=.5f;for(int i=0;i<o;i++){s+=a*ns(p);p=v3(p.x*2.03f+17.1f,p.y*2.03f+3.7f,p.z*2.03f+9.2f);a*=.5f;}return s;}
static inline float voro(V p,float*edge){int X=(int)floorf(p.x),Y=(int)floorf(p.y),Z=(int)floorf(p.z);float a=9,b=9;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){int x=X+i,y=Y+j,z=Z+k;V q=v3(x+h3(x,y,z),y+h3(x+31,y,z),z+h3(x,y+57,z));float d=len(sub(q,p));if(d<a){b=a;a=d;}else if(d<b)b=d;}
  if(edge)*edge=b-a;return a;}
static inline V aces(V c){float *f=&c.x;for(int i=0;i<3;i++){float x=f[i];if(x<0)x=0;f[i]=sat((x*(2.51f*x+.03f))/(x*(2.43f*x+.59f)+.14f));}return c;}
static inline unsigned char b8(float x){return (unsigned char)(sat(powf(sat(x),1/2.2f))*255.f+.5f);}
static inline float rnd(unsigned*s){*s=*s*1664525u+1013904223u;return ((*s>>8)&0xffffff)/16777216.f;}
