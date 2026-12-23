# Doğrusal kareyi parlama + renk derecelendirme ile bitirir
import sys,numpy as np,cv2
def grade(path,w,h,exp=1.0,sat=1.12):
    a=np.fromfile(path,np.float32).reshape(h,w,4);c=a[...,:3].copy();s=w/1080
    br=np.maximum(c-0.55,0);bl=np.zeros_like(c);small=cv2.resize(br,(w//4,h//4),interpolation=cv2.INTER_AREA)
    for sg,k in((2.5,.26),(8,.15),(26,.085)):bl+=cv2.resize(cv2.GaussianBlur(small,(0,0),sg*s+.3),(w,h),interpolation=cv2.INTER_LINEAR)*k
    c=(c+bl)*exp
    L=c@np.array([.3,.59,.11],np.float32);c=np.maximum(L[...,None]+(c-L[...,None])*sat,0)
    c=np.clip((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0,1)**(1/2.2)
    y,x=np.mgrid[0:h,0:w];v=1-.30*np.clip((((x/w-.5)/.72)**2+((y/h-.5)/.70)**2),0,1);c*=v[...,None]
    c+=(np.random.default_rng(1).random((h,w,1),np.float32)-.5)/255*1.5
    return np.clip(c*255,0,255).astype(np.uint8),a[...,3]
