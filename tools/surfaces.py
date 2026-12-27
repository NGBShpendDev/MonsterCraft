# Paints the tiling building and bark surfaces, then packs every texture as webp.
import numpy as np,sys
from PIL import Image
TEX=sys.argv[1];K=512
def fn(beta,seed,sy=1,sx=1,lo=1,hi=999):
    g=np.random.default_rng(seed);f=np.fft.fft2(g.normal(size=(K,K)));a=np.fft.fftfreq(K)*K;X,Y=np.meshgrid(a,a);k=np.hypot(X*sx,Y*sy);k[0,0]=1
    r=np.real(np.fft.ifft2(f*np.where((k>=lo)&(k<=hi),k**(-beta/2),0)));r-=r.mean();return r/r.std()
hx=lambda h:np.array([(h>>16)&255,(h>>8)&255,h&255])/255.
Y,X=np.mgrid[0:K,0:K]/K
sm=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t:a+(b-a)*t[...,None]
def normal(h,s):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*s;dy=(np.roll(h,-1,0)-np.roll(h,1,0))*s;n=np.dstack([-dx,dy,np.ones_like(h)]);return n/np.linalg.norm(n,axis=2,keepdims=True)
out=[]
def lay(c,h,s):
    h=(h-h.min())/(h.max()-h.min()+1e-9);n=normal(h,s);cav=np.clip(h-(sum(np.roll(h,(d,e),(0,1)) for d in (-6,0,6) for e in (-6,0,6))/9),-1,1)
    c=np.clip(c*(1+cav*1.9)[...,None],0,1);out.append((c,np.dstack([n[...,0]*.5+.5,n[...,1]*.5+.5,h])))
# 0 fibrous bark with lichen
r=np.abs(fn(2.4,1,2.6,.32));g2=fn(2.6,2);h=sm(r,.0,1.1)*.8+.1*fn(1.4,3,2,.3);c=mix(hx(0x2c231b),hx(0x776450),sm(h,.1,.95));c=mix(c,hx(0x6f7c50),sm(g2,.6,1.7)*.6);lay(c,h,11)
def boards(n,seed,cA,cB,gap=.02,knots=5):
    g=np.random.default_rng(seed);i=np.floor(X*n).astype(int);u=X*n-i;tone=g.uniform(-1,1,n)[i];off=g.uniform(0,1,n)[i]
    y=(Y+off)%1;joint=np.minimum(y,1-y);grain=fn(1.9,seed+1,1.9,.12);fine=fn(1.1,seed+2,1,.07);edge=np.minimum(u,1-u)/n
    h=.75+.07*grain+.05*fine-1.1*(1-sm(edge,.0,gap*.32))-.9*(1-sm(joint,.001,.005))+.09*tone
    c=mix(cA,cB,np.clip(.5+.2*tone+.17*grain+.1*fine,0,1))
    for k in range(knots):
        a,b=(g.integers(n)+.5+g.uniform(-.15,.15))/n,g.uniform();d=np.hypot((X-a)*2.2,((Y-b+.5)%1-.5));m=np.exp(-(d/.022)**2);c=mix(c,hx(0x2a1a10),m*.8);h-=.12*m
    for s in (.03,.97):
        d=np.hypot((np.minimum(np.abs(u-.2),np.abs(u-.8)))/n,np.abs(((y-s+.5)%1)-.5)*1.);m=sm(-d,-.0065,-.0045);c=mix(c,hx(0x25211f),m);h+=.08*m
    dark=(1-sm(edge,.0,gap*.4));c*=(1-.75*dark-.55*(1-sm(joint,.001,.005)))[...,None];return c,h
c,h=boards(6,10,hx(0x59422e),hx(0x94724e));lay(c,h,9)                                    # 1 planks
# 2 thatch
row=5;v=Y*row;q=v-np.floor(v);st=fn(1.3,20,1,.05)+.6*fn(1.8,21,1,.1);h=.55*q+.2*st*.5;c=mix(hx(0x4c3a20),hx(0xb79a5b),np.clip(.36+.3*q+.2*st,0,1));c=mix(c,hx(0x586b32),sm(fn(3,22),.7,1.8)*.55);lay(c*(1-.5*np.exp(-q*14))[...,None],h,9)
def bricks(nx,ny,seed,cA,cB,mort,round_=.1,moss=0,jit=.35):
    g=np.random.default_rng(seed);wx=.012*fn(3,seed+5);wy=.012*fn(3,seed+6);x=(X+wx*.35)%1;y=(Y+wy*.35)%1;j=np.floor(y*ny).astype(int)%ny;u=x*nx+.5*(j%2);i=np.floor(u).astype(int)%nx;fu=u-np.floor(u);fv=y*ny-np.floor(y*ny)
    e=np.minimum(np.minimum(fu,1-fu)/nx,np.minimum(fv,1-fv)/ny);t=g.uniform(-1,1,(ny,nx))[j,i];b=sm(e,.004,.004+round_*.16);n=fn(2.3,seed+1);h=b*(.7+.13*t)+.055*n
    c=mix(cA,cB,np.clip(.5+jit*t+.13*n,0,1));c=mix(mort*np.ones(3),c,b)
    if moss:c=mix(c,hx(0x556b30),np.clip(sm(fn(2.8,seed+2),.3,1.5)*moss+(1-b)*moss*.6,0,1))
    lay(c,h,10)
bricks(4,6,30,hx(0x64625a),hx(0x969286),hx(0x35332d),.14,.35)                             # 3 cut stone
# 4 hewn beam
gr=fn(2.0,40,2.4,.1);h=.6+.12*gr+.1*fn(3,41);c=mix(hx(0x3c2b1d),hx(0x78583a),np.clip(.48+.23*gr,0,1));lay(c,h,8)
# 5 woven cloth, neutral so instances can dye it
n=48;w=np.sin(X*n*2*np.pi)*np.sin(Y*n*2*np.pi);h=.5+.2*w+.1*fn(1.5,50);lay(np.ones((K,K,3))*(.82+.05*w+.05*fn(2.4,51))[...,None],h,3)
bricks(4,8,60,hx(0x8c4c30),hx(0xb5714a),hx(0x6e5f4e),.1,.12)                              # 6 fired clay
# 7 packed earth
a=fn(2.6,70);b=fn(1.5,71);h=.5+.18*a+.08*b;c=mix(hx(0x43321f),hx(0x7a5f3f),np.clip(.5+.2*a+.12*b,0,1));lay(c,h,7)
bricks(3,3,80,hx(0x3f4a41),hx(0x74806c),hx(0x20261e),.2,.8)                               # 8 mossed temple block
# 9 hammered metal
a=fn(2.2,90,1,1,6);h=.5+.1*a;c=mix(hx(0x4b4a48),hx(0x8b8378),np.clip(.5+.18*fn(2.6,91),0,1));c=mix(c,hx(0x7a4526),sm(fn(2.4,92),1.,2)*.7);lay(c,h,4)
A=np.concatenate([a for a,_ in out]);N=np.concatenate([b for _,b in out])
sv=lambda a,n,q:Image.fromarray((np.clip(a,0,1)*255+.5).astype('u1') if a.dtype!=np.uint8 else a).save('textures/'+n+'.webp',quality=q,method=4)
sv(A,'surface',90);sv(N,'surface_n',92)
sv(np.load(TEX+'/ground.npy'),'ground',88);sv(np.load(TEX+'/ground_n.npy'),'ground_n',90)
f=np.load(TEX+'/foliage.npy');Image.fromarray(f).save('textures/foliage.webp',quality=90,method=4,exact=True);sv(np.load(TEX+'/foliage_n.npy'),'foliage_n',90)
o=Image.new('RGB',(1600,960))
for k,(c,n) in enumerate(out):o.paste(Image.fromarray((c*255).astype('u1')).resize((318,318)),((k%5)*320,(k//5)*320))
g=np.load(TEX+'/ground.npy')
for k in range(5):o.paste(Image.fromarray(g[k*1024:(k+1)*1024]).resize((318,318)),(k*320,640))
o.save(TEX+'/../prev.jpg',quality=85)
