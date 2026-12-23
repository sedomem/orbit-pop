import { useEffect, useRef } from 'react';
import { artUrl } from '../game/art';

export interface SceneSignal {
  /** -1..1 nişan sapması */
  sway: number;
  /** kamera kaydırması (tahta birimi) */
  scroll: number;
  /** 0..1 darbe parlaması */
  flash: number;
  waves: Array<{ x: number; y: number; age: number; amp: number }>;
}

export const createSceneSignal = (): SceneSignal => ({ sway: 0, scroll: 0, flash: 0, waves: [] });

const VERT = 'attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
const FRAG = `precision highp float;varying vec2 v;uniform sampler2D img,dep;uniform float t,asp,sway,scr,flash,dim;uniform int world;uniform vec4 w[4];
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 fit(vec2 u){float ia=.4615;if(asp>ia)u.y=(u.y-.5)*ia/asp+.5;else u.x=(u.x-.5)*asp/ia+.5;return u;}
float motes(vec2 u,float n,float sp,float sz){vec2 q=vec2(u.x*asp*n,u.y*n-t*sp);vec2 i=floor(q);float r=h(i+n);if(r<.55)return 0.;vec2 c=vec2(.5+.32*sin(t*(.4+r)+r*40.),.5+.25*cos(t*.5+r*17.));float d=length(fract(q)-c);return smoothstep(sz*r,0.,d)*(.45+.55*sin(t*(1.+r*2.)+r*60.));}
void main(){vec2 u=vec2(v.x,1.-v.y);
 for(int i=0;i<4;i++){if(w[i].w>.001){vec2 d=(u-w[i].xy)*vec2(asp,1.);float l=length(d),R=w[i].z*.85;float k=exp(-pow((l-R)*16.,2.))*w[i].w;u-=normalize(d+1e-5)*k*.045;}}
 vec2 f=(fit(u)-.5)*.93+.5;float z=texture2D(dep,f).r;vec2 o=vec2(sway*.020+sin(t*.23)*.006,-scr*.00006+cos(t*.19)*.004)*(z-.18);
 if(world==3)o+=vec2(sin(f.y*90.-t*3.),cos(f.x*70.+t*2.))*.0011*smoothstep(.35,.9,f.y);
 if(world==5){vec2 c=f-vec2(.5,.44);float a=.012*sin(t*.35)*exp(-dot(c,c)*9.);o+=vec2(-c.y,c.x)*a;}
 vec3 c=texture2D(img,f+o).rgb;
 float L=dot(c,vec3(.3,.6,.1));c+=c*smoothstep(.55,1.,L)*(.10+.10*sin(t*1.7+f.y*9.+f.x*5.));
 if(world==4&&f.y<.55)c+=vec3(.02,.16,.12)*(.5+.5*sin(f.x*14.+t*.7+sin(f.y*6.+t*.4)*2.))*smoothstep(.55,.1,f.y)*smoothstep(.15,.6,c.g);
 vec3 m=world==1?vec3(.45,1.,.65):world==2?vec3(.8,.6,1.):world==3?vec3(1.,.5,.12):world==4?vec3(.85,.95,1.):world==5?vec3(1.,.4,.85):vec3(1.,.85,.75);
 float s=world==4?-1.:1.;vec2 uu=vec2(u.x+sway*.02,s<0.?u.y:1.-u.y);
 c+=m*(motes(uu,7.,.10,.10)*.9+motes(uu+.37,12.,.17,.12)*.6+motes(uu+.71,20.,.26,.14)*.35);
 float col=smoothstep(.62,.0,abs(v.x-.5));c*=mix(1.,dim,col*smoothstep(1.02,.55,u.y)*.75+.25);
 c+=m*flash*.16;gl_FragColor=vec4(c,1.);}`;

/** Derinlik haritalı canlı arka plan: paralaks, şok dalgası bükülmesi, ışık tozları */
export function Backdrop({
  world,
  dim = 1,
  paused = false,
  signalRef,
}: {
  world: number;
  dim?: number;
  paused?: boolean;
  signalRef?: React.MutableRefObject<SceneSignal>;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const live = useRef({ paused, dim });
  live.current = { paused, dim };

  useEffect(() => {
    const cv = ref.current;
    const gl = cv?.getContext('webgl', { alpha: false, antialias: false, powerPreference: 'low-power' });
    if (!cv || !gl) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prog = gl.createProgram()!;
    for (const [type, src] of [
      [gl.VERTEX_SHADER, VERT],
      [gl.FRAGMENT_SHADER, FRAG],
    ] as const) {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
    }
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.bindAttribLocation(prog, 0, 'p');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'p'), 2, gl.FLOAT, false, 0, 0);
    const u = (n: string) => gl.getUniformLocation(prog, n);
    const loc = {
      t: u('t'), asp: u('asp'), sway: u('sway'), scr: u('scr'), flash: u('flash'),
      dim: u('dim'), world: u('world'), w: u('w'),
    };
    gl.uniform1i(u('img'), 0);
    gl.uniform1i(u('dep'), 1);
    gl.uniform1i(loc.world, world);

    let ready = 0;
    let dead = false;
    [`bg${world}`, `depth${world}`].forEach((name, unit) => {
      const im = new Image();
      im.onload = () => {
        if (dead) return;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        for (const [k, val] of [
          [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
          [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
          [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        ])
          gl.texParameteri(gl.TEXTURE_2D, k, val);
        ready++;
      };
      im.src = artUrl(name);
    });

    const size = () => {
      const s = Math.min(window.devicePixelRatio || 1, 2) * 0.75;
      cv.width = Math.round(cv.clientWidth * s);
      cv.height = Math.round(cv.clientHeight * s);
      gl.viewport(0, 0, cv.width, cv.height);
    };
    size();
    window.addEventListener('resize', size);

    const waves = new Float32Array(16);
    let raf = 0;
    let last = 0;
    let time = 0;
    let shown = false;
    let sway = 0;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = (now - last) / 1000;
      // Arka plan ~30 fps çizilir: pil ve ısı için
      if (ready < 2 || (dt < 0.03 && !signalRef?.current.waves.length) || (live.current.paused && shown)) return;
      last = now;
      if (!still) time += Math.min(dt, 0.05);
      const s = signalRef?.current;
      sway += ((s?.sway ?? 0) - sway) * Math.min(1, dt * 5);
      waves.fill(0);
      s?.waves.slice(-4).forEach((wv, i) => waves.set([wv.x, wv.y, wv.age, wv.amp], i * 4));
      gl.uniform1f(loc.t, time);
      gl.uniform1f(loc.asp, cv.width / Math.max(1, cv.height));
      gl.uniform1f(loc.sway, sway);
      gl.uniform1f(loc.scr, s?.scroll ?? 0);
      gl.uniform1f(loc.flash, s?.flash ?? 0);
      gl.uniform1f(loc.dim, live.current.dim);
      gl.uniform4fv(loc.w, waves);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!shown) {
        shown = true;
        cv.style.opacity = '1';
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', size);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [world, signalRef]);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
      <img
        src={artUrl(`bg${world}_s`)}
        alt=""
        className="absolute inset-0 h-full w-full object-cover"
        style={{ filter: `brightness(${0.4 + dim * 0.6})` }}
      />
      <canvas key={world} ref={ref} className="absolute inset-0 h-full w-full transition-opacity duration-300" style={{ opacity: 0 }} />
    </div>
  );
}
