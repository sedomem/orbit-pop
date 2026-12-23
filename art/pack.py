# Ham kareleri oyunun kullandığı webp dosyalarına paketler
import sys,os,numpy as np,cv2
from PIL import Image
sys.path.insert(0,os.path.dirname(__file__));from grade import grade
RAW,OUT='/tmp/w/raw','/home/claude/orbit/src/assets/art';os.makedirs(OUT,exist_ok=True)
def r(n,s):return Image.frombuffer('RGBA',(s,s),open(f'{RAW}/{n}.rgba','rb').read(),'raw','RGBA',0,1)
C=['ruby','cyan','emerald','amber','violet','pearl'];T=160
def sheet(names,fn,src=192,t=T):
    S=Image.new('RGBA',(t*len(names),t));[S.paste(r(n,src).resize((t,t),Image.LANCZOS),(i*t,0)) for i,n in enumerate(names)];S.save(f'{OUT}/{fn}.webp',quality=90,method=6)
for s in['cosmic_gloss','crystal_facet','neon_core','solar_ember']:sheet([f'orb_{s}_{c}' for c in C],f'orbs_{s}')
sheet([f'orb_shift_{c}' for c in C],'orbs_shift')
sheet([f'orb_sp_{s}' for s in['stone','prism','nova','lightning','fireball','core','precision']],'orbs_special')
sheet(['p192_crystal','p192_cracked','p192_ice'],'shells')
L=['apex_pulse','nebula_ring','solar_forge','cryo_prism','void_sovereign']
sheet([f'p256_base_{l}' for l in L]+[f'p256_ring_{l}' for l in L],'launchers',256,256)
for i in range(1,6):r(f'p384_boss_{i}',384).save(f'{OUT}/boss{i}.webp',quality=90,method=6)
for n in['star','star_off','coin','gift','lock','cup','gear','map','flame','palette','play']:r(f'p160_ic_{n}',160).resize((128,128),Image.LANCZOS).save(f'{OUT}/ic_{n}.webp',quality=90,method=6)
im=Image.open('/tmp/w/logo.png');im.resize((900,int(900*im.height/im.width)),Image.LANCZOS).save(f'{OUT}/logo.webp',quality=92,method=6)
for i in range(6):
    a,d=grade(f'/tmp/w/full{i}.f',1080,2340);cv2.imwrite(f'/tmp/w/full{i}.png',a[:,:,::-1]);Image.fromarray(a).save(f'{OUT}/bg{i}.webp',quality=82,method=6)
    Image.fromarray(a).resize((360,780),Image.LANCZOS).save(f'{OUT}/bg{i}_s.webp',quality=78,method=6)
    z=np.clip((1/np.maximum(d,1.)-1/60)/(1/2.5),0,1)**.6;z=cv2.resize(z.astype(np.float32),(180,390),interpolation=cv2.INTER_AREA);z=cv2.GaussianBlur(cv2.dilate(z,np.ones((5,5))),(0,0),2.2);Image.fromarray((z*255).astype(np.uint8)).save(f'{OUT}/depth{i}.webp',quality=80)
