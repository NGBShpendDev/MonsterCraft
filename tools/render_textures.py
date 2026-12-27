# Blender: renders foliage cards and ground tiles from real leaf, twig and stone geometry.
#   Blender -b --factory-startup -P tools/render_textures.py -- <outdir> [foliage|ground]
import bpy,sys,os,math
import numpy as np
argv=sys.argv[sys.argv.index('--')+1:];OUT=argv[0];what=argv[1:] or ['foliage','ground']
os.makedirs(OUT,exist_ok=True)
rng=np.random.default_rng(11)
sin,cos,pi=np.sin,np.cos,np.pi
class Mesh:
    def __init__(s):s.v=[];s.c=[];s.f=[];s.n=0
    def grid(s,P,C):  # P: (a,b,3)
        a,b=P.shape[:2];i=np.arange(a*b).reshape(a,b)+s.n
        f=np.stack([i[:-1,:-1],i[1:,:-1],i[1:,1:],i[:-1,1:]],-1).reshape(-1,4)
        s.v.append(P.reshape(-1,3));s.c.append(np.broadcast_to(C,P.shape).reshape(-1,3));s.f.append(f);s.n+=a*b
    def data(s):return np.concatenate(s.v),np.concatenate(s.c),np.concatenate(s.f)
def rot(ax,ay,az):
    a,b,c=cos([ax,ay,az]);d,e,f=sin([ax,ay,az])
    X=np.array([[1,0,0],[0,a,-d],[0,d,a]]);Y=np.array([[b,0,e],[0,1,0],[-e,0,b]]);Z=np.array([[c,-f,0],[f,c,0],[0,0,1]])
    return Z@Y@X
def hexc(h):
    c=np.array([(h>>16)&255,(h>>8)&255,h&255])/255.;return c
# Leaf: grows along +y from the origin, width along x, folded about its midrib.
def leaf(m,pos,R,L,W,col,shape='oval',fold=.25,curl=.35,vein=.16,na=9,nb=17,dark=.72,jag=0,seed=0):
    u=np.linspace(-1,1,na)[:,None];t=np.linspace(0,1,nb)[None]
    if shape=='oval':w=sin(pi*t**.75)**.8
    elif shape=='lance':w=(sin(pi*t**.6)**.9)*(1-.25*t)
    elif shape=='needle':w=np.minimum(1,8*t)*np.minimum(1,5*(1-t))
    elif shape=='heart':w=np.where(t<.22,(np.maximum(t,0)/.22)**.42,np.maximum(0,1-(t-.22)/.78)**.62)
    elif shape=='round':w=np.sqrt(np.maximum(0,1-(2*t-1)**2))
    else:w=sin(pi*t)
    if jag:w=w*(1-jag*(np.abs(sin(t*37+seed))**3))
    x=u*w*W;y=t*L+(0 if shape!='heart' else -.16*L*np.abs(u)**1.5*(1-t)**3)
    z=fold*np.abs(u)*w*W-curl*L*t*t+.03*L*sin(t*19+seed)*np.abs(u)
    P=np.stack(np.broadcast_arrays(x,y,z),-1)@R.T+np.asarray(pos)
    v=np.abs(u);rib=np.exp(-(v*w/.07)**2);side=np.abs(sin((t*9-v*1.6)*pi))**10
    shade=dark+(1-dark)*(1-v*.5)+vein*rib+vein*.7*side*(1-rib)-.12*t
    C=np.asarray(col)[None,None]*shade[...,None]+np.array([.05,.05,.0])*rib[...,None]*vein*3
    m.grid(P,C)
def tube(m,pts,r0,r1,col,sides=7):
    pts=np.asarray(pts,float);n=len(pts);T=np.gradient(pts,axis=0);T/=np.linalg.norm(T,axis=1)[:,None]+1e-9
    ref=np.array([0,0,1.]) if abs(T[0,2])<.9 else np.array([1.,0,0])
    A=np.cross(T,ref);A/=np.linalg.norm(A,axis=1)[:,None]+1e-9;B=np.cross(T,A)
    th=np.linspace(0,2*pi,sides+1);r=np.linspace(r0,r1,n)[:,None,None]
    P=pts[:,None]+r*(A[:,None]*cos(th)[None,:,None]+B[:,None]*sin(th)[None,:,None])
    m.grid(P,np.asarray(col)*(np.linspace(.8,1.1,sides+1)[None,:,None]))
def tint(c,a=.12):return np.clip(c*(1+rng.uniform(-a,a))+rng.uniform(-a,a,3)*.12,0,1)
def spine(p0,ang,L,bend,n=14):
    pts=[np.array(p0,float)];a=ang
    for i in range(n):pts.append(pts[-1]+np.array([sin(a),cos(a),0])*L/n);a+=bend/n
    return np.array(pts)
G=[hexc(h) for h in (0x4c7a2c,0x3f6d2a,0x5d8a34,0x35602a)]
def twig_leaves(m,pts,n,L,W,cols,shape='oval',spread=1.,both=True,z=.1,**k):
    for i in range(n):
        t=.12+.88*(i+.5)/n;j=min(len(pts)-2,int(t*(len(pts)-1)));p=pts[j]+(pts[j+1]-pts[j])*(t*(len(pts)-1)-j)
        d=pts[j+1]-pts[j];a=math.atan2(d[0],d[1]);s=1 if i%2 else -1
        q=s*spread*rng.uniform(.65,1.2)*(1-.55*t**4);size=(1-.35*t)*rng.uniform(.75,1.15)
        leaf(m,p+[0,0,rng.uniform(-.5,1)*z],rot(rng.uniform(-.25,.35),rng.uniform(-.7,.7),-(a+q)),L*size,W*size,tint(cols[rng.integers(len(cols))]),shape,seed=rng.uniform(0,9),**k)
def cell_cypress(m):
    main=spine([0,-.98,0],0,1.85,.12);tube(m,main,.014,.004,hexc(0x5b4a35))
    for i in range(30):
        t=(i+1)/31;p=main[int(t*14)];s=1 if i%2 else -1;L=.72*(1-t*.62)*rng.uniform(.8,1.1)*min(1,.45+t*4)
        sp=spine(p+[0,0,rng.uniform(-.05,.1)],s*rng.uniform(.85,1.15),L,-s*.45,9);tube(m,sp,.006,.002,hexc(0x5b5a35),5)
        c=tint(hexc(0x56803a),.22)
        for k in range(26):
            q=(k+.5)/26;b=sp[int(q*9)];d=sp[min(9,int(q*9)+1)]-sp[int(q*9)];a=math.atan2(d[0],d[1])
            for e in (1,-1):leaf(m,b,rot(rng.uniform(-.2,.3),0,-(a+e*rng.uniform(.8,1.15))),.105*(1-.5*q),.0085,tint(c,.12),'needle',na=3,nb=4,vein=0)
def cell_broad(m,cols,L=.42,W=.12,n=5,shape='oval',leaves=11,**k):
    for i in range(n):
        a=(i-(n-1)/2)*.5+rng.uniform(-.1,.1);sp=spine([0,-.98,0],a*.9,1.62-.35*abs(a),rng.uniform(-.4,.4)-a*.2);tube(m,sp,.017,.005,hexc(0x5a4a2f))
        twig_leaves(m,sp,leaves,L,W,cols,shape,.95,z=.18,**k)
def cell_mangrove(m):
    for i in range(17):
        a=rng.uniform(-1.4,1.4);r=rng.uniform(.0,.75);c=np.array([r*sin(a*1.3),-.62+r*1.3*abs(cos(a))+.1,rng.uniform(-.1,.3)])
        tube(m,[np.array([0,-.98,0]),c*[.4,.6,1]+[0,-.3,0],c],.012,.006,hexc(0x66503a))
        for k in range(9):
            leaf(m,c,rot(rng.uniform(-.1,.7),rng.uniform(-.4,.4),k*2.4+rng.uniform(-.3,.3)),.34*rng.uniform(.7,1.1),.085,tint(hexc((0x4f7d2e,0x6b8f35,0x3e6b2c)[k%3]),.14),'oval',curl=.15,vein=.2)
def cell_fern(m):
    main=spine([0,-.99,0],0,1.92,.1,30);tube(m,main,.014,.003,hexc(0x6a6a35))
    for i in range(46):
        t=(i+1)/47;p=main[min(29,int(t*30))]
        for s in (1,-1):
            L=.6*sin(pi*min(1,t*.86+.12))**.8*(1.02-t*.35);a=s*(1.28-.55*t);sp=spine(p,a,L,-s*.25,8)
            c=tint(hexc(0x4f8a30),.16)
            for k in range(13):
                q=(k+.6)/13;b=sp[min(8,int(q*8))]
                for e in (1,-1):leaf(m,b,rot(rng.uniform(-.1,.2),0,-(a+e*1.05)),.075*(1.05-q)+.012,.02*(1.1-q),tint(c,.07),'oval',na=3,nb=5,vein=.1)
def cell_palm(m):
    main=spine([0,-.99,0],0,1.95,.06,30);tube(m,main,.02,.004,hexc(0x8b8a48))
    for i in range(58):
        t=(i+1)/60;p=main[min(29,int(t*30))]
        for s in (1,-1):
            L=.72*sin(pi*min(1,t*.8+.17))**.7;a=s*(1.12-.75*t**1.5)+rng.uniform(-.05,.05)
            leaf(m,p+[0,0,.02*s],rot(rng.uniform(-.15,.25),rng.uniform(-.5,.5),-a),L,.02,tint(hexc(0x5c8c33),.16),'lance',na=5,nb=9,curl=.2,vein=.22)
def cell_moss(m):
    for i in range(80):
        x=rng.normal(0,.3);L=rng.uniform(.6,1.95)*(1-min(.75,abs(x)*.8));pts=[np.array([x*.7,.99,rng.uniform(-.1,.1)])]
        for k in range(12):pts.append(pts[-1]+[rng.normal(0,.016)+x*.02,-L/12,0])
        c=tint(hexc((0x8d9a78,0x76865f,0x9ba788)[i%3]),.16);tube(m,pts,.0045,.0015,c,4)
        for k in range(26):
            q=rng.uniform(0,1);b=pts[int(q*12)];a=pi+rng.uniform(-.95,.95);leaf(m,b,rot(0,0,-a),rng.uniform(.07,.17),.0038,tint(c,.15),'needle',na=3,nb=3,vein=0)
def cell_vine(m):
    for i in range(4):
        pts=[np.array([(i-1.5)*.2,.99,0])]
        for k in range(16):pts.append(pts[-1]+[.07*sin(k*.9+i*2)+rng.normal(0,.02),-1.94/16*rng.uniform(.75,1),0])
        pts=np.array(pts);tube(m,pts,.013,.006,hexc(0x5c4a30));
        for k in range(25):
            p=pts[int(k/25*16)];leaf(m,p+[0,0,.03],rot(rng.uniform(-.2,.5),rng.uniform(-.5,.5),pi+rng.uniform(-1.4,1.4)),rng.uniform(.13,.25),.085,tint(G[k%4],.15),'heart',vein=.24,curl=.2)
def cell_ear(m):
    tube(m,spine([0,-.99,0],0,.42,0),.03,.02,hexc(0x7a9a4a));leaf(m,[0,-.66,0],rot(0,0,0),1.6,.76,hexc(0x3f7a30),'heart',na=41,nb=61,vein=.24,curl=.05,fold=.1)
def cell_banana(m):
    leaf(m,[0,-.99,0],rot(0,0,0),1.95,.34,hexc(0x5f9636),'lance',na=33,nb=97,vein=.2,curl=.04,fold=.18,jag=.42)
def cell_reed(m):
    for i in range(38):
        x=rng.normal(0,.2);L=rng.uniform(1.0,1.95);leaf(m,[x,-.99,rng.uniform(-.1,.1)],rot(0,rng.uniform(-.5,.5),-(x*.5+rng.normal(0,.13))),L,.02,tint(hexc((0x7a8c3a,0x5d7a30,0x9a9450)[i%3]),.15),'lance',na=5,nb=20,curl=.05,vein=.1)
    for i in range(5):
        x=(i-2)*.13;sp=spine([x*.4,-.99,.12],x*.6,rng.uniform(1.55,1.85),.05);tube(m,sp,.008,.006,hexc(0x8a8a50));tube(m,sp[-4:-1]+[0,0,.02],.034,.034,hexc(0x5a3820),10)
def cell_grass(m):
    for i in range(130):
        x=rng.normal(0,.34);L=rng.uniform(.6,1.8)*(1-min(.6,abs(x)*.45));leaf(m,[x*.7,-.99,rng.uniform(-.1,.1)],rot(0,rng.uniform(-.6,.6),-(x*.5+rng.normal(0,.22))),L,.014,tint(hexc((0x5d8232,0x476f2b,0x7d8d3c)[i%3]),.18),'lance',na=3,nb=12,curl=.02,vein=.1,dark=.8)
def cell_lily(m):
    a=np.linspace(.16,2*pi-.16,70)[:,None];r=np.linspace(0,1,24)[None]
    P=np.stack(np.broadcast_arrays(r*.96*sin(a),r*.96*cos(a),.06*r**8+.012*sin(a*9)*r),-1)
    v=np.abs(cos(a*11))**14;C=hexc(0x4a7f3c)*(.78+.3*v*(r>.05)+.12*r)[...,None]+np.array([.18,.05,.03])*(np.clip(r-.86,0,1)*2.4)[...,None];m.grid(P,C)
def cell_flower(m):
    cell=[hexc(0xd45ba0),hexc(0xe88fc0),hexc(0xb03a86)]
    for i in range(5):
        sp=spine([(i-2)*.05,-.99,0],(i-2)*.2,rng.uniform(1.1,1.6),rng.uniform(-.4,.4));tube(m,sp,.011,.005,hexc(0x5d7a35))
        twig_leaves(m,sp[:7],5,.4,.07,G,'lance')
        for k in range(7):
            p=sp[7+k]+[rng.normal(0,.06),0,.08]
            for q in range(5):leaf(m,p,rot(.35,0,q*2*pi/5+k),.13,.055,tint(cell[k%3],.1),'oval',vein=.2,na=5,nb=8)
            leaf(m,p+[0,-.02,.05],rot(0,0,0),.05,.025,hexc(0xf6d45a),'round',na=5,nb=6)
def cell_bush(m):
    for i in range(11):
        a=(i-5)*.27;sp=spine([0,-.99,0],a,rng.uniform(1.2,1.75)-.25*abs(a),rng.uniform(-.3,.3));tube(m,sp,.012,.004,hexc(0x5a4a2f))
        twig_leaves(m,sp,17,.24,.075,G,'oval',1.,z=.2)
def cell_herb(m):
    for i in range(7):
        a=(i-3)*.33;leaf(m,[0,-.99,.02*i],rot(0,rng.uniform(-.4,.4),-a),rng.uniform(.9,1.3),.12,tint(hexc(0x3f7f5a),.1),'lance',vein=.25,na=9,nb=20)
    for i in range(4):
        sp=spine([0,-.99,.1],(i-1.5)*.24,rng.uniform(1.3,1.75),0);tube(m,sp,.012,.007,hexc(0x4f8a6a));p=sp[-1]
        for q in range(7):leaf(m,p,rot(.3,0,q*2*pi/7),.18,.05,hexc(0x7df0e2),'oval',vein=.25,na=5,nb=8)
        leaf(m,p+[0,-.035,.05],rot(0,0,0),.07,.035,hexc(0xfff6c0),'round',na=5,nb=6)
cells=[cell_cypress,lambda m:cell_broad(m,G),lambda m:cell_broad(m,[hexc(0x2f6a2c),hexc(0x3b7a30),hexc(0x598f38)],.52,.16,4,'oval',8,vein=.24),cell_mangrove,
  cell_fern,cell_palm,cell_moss,cell_vine,cell_ear,cell_banana,cell_reed,cell_grass,cell_lily,cell_flower,cell_bush,cell_herb]
# ---- scene helpers
S=bpy.context.scene
for o in list(bpy.data.objects):bpy.data.objects.remove(o)
S.render.engine='CYCLES';S.cycles.samples=24;S.cycles.use_denoising=False;S.cycles.max_bounces=0
try:
    pr=bpy.context.preferences.addons['cycles'].preferences;pr.compute_device_type='METAL';pr.get_devices()
    for d in pr.devices:d.use=True
    S.cycles.device='GPU'
except Exception as e:print('cpu',e)
S.view_settings.view_transform='Raw';S.render.film_transparent=True;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='16'
S.cycles.pixel_filter_type='BLACKMAN_HARRIS';S.cycles.filter_width=1.2
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam'));S.collection.objects.link(cam);S.camera=cam;cam.data.type='ORTHO';cam.location=(0,0,10);cam.data.clip_end=50
def emit(name,build):
    mat=bpy.data.materials.new(name);mat.use_nodes=True;t=mat.node_tree;t.nodes.clear();o=t.nodes.new('ShaderNodeOutputMaterial');e=t.nodes.new('ShaderNodeEmission');t.links.new(e.outputs[0],o.inputs[0]);build(t,e);return mat
def b_col(t,e):
    a=t.nodes.new('ShaderNodeAttribute');a.attribute_name='Col';ao=t.nodes.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.12;ao.samples=8
    mx=t.nodes.new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs[0].default_value=.62;t.links.new(a.outputs[0],mx.inputs[6]);t.links.new(ao.outputs[0],mx.inputs[7]);t.links.new(mx.outputs[2],e.inputs[0])
def b_nrm(t,e):
    g=t.nodes.new('ShaderNodeNewGeometry');m=t.nodes.new('ShaderNodeVectorMath');m.operation='MULTIPLY_ADD';m.inputs[1].default_value=(.5,.5,.5);m.inputs[2].default_value=(.5,.5,.5);t.links.new(g.outputs['Normal'],m.inputs[0]);t.links.new(m.outputs[0],e.inputs[0])
def b_pos(t,e):
    g=t.nodes.new('ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],e.inputs[0])
MC,MN,MP=emit('c',b_col),emit('n',b_nrm),emit('p',b_pos)
def show(m,smooth=True):
    v,c,f=m.data();me=bpy.data.meshes.new('m');me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype('f4').ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.astype('i4').ravel())
    me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype='i4'));me.polygons.foreach_set('use_smooth',np.ones(len(f),bool));me.update(calc_edges=True);me.validate()
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[c,np.ones(len(c))].astype('f4').ravel())
    o=bpy.data.objects.new('m',me);S.collection.objects.link(o);return o
def shot(o,mat,res):
    o.data.materials.clear();o.data.materials.append(mat);S.render.resolution_x=S.render.resolution_y=res;S.render.filepath=OUT+'/_t.exr';bpy.ops.render.render(write_still=True)
    im=bpy.data.images.load(OUT+'/_t.exr',check_existing=False);im.colorspace_settings.name='Non-Color';a=np.empty(res*res*4,'f4');im.pixels.foreach_get(a);bpy.data.images.remove(im);return a.reshape(res,res,4)[::-1]
def save(name,a):  # rows top first, 0..1
    np.save(OUT+'/'+name+'.npy',(np.clip(a,0,1)*255+.5).astype('u1'))
if 'foliage' in what:
    K=512;A=np.zeros((4*K,4*K,4),'f4');B=np.zeros((4*K,4*K,3),'f4');cam.data.ortho_scale=2
    for i,c in enumerate(cells):
        m=Mesh();c(m);o=show(m);a=shot(o,MC,K);n=shot(o,MN,K);bpy.data.objects.remove(o)
        al=a[...,3:4];rgb=np.where(al>.02,a[...,:3]/np.maximum(al,.02),0);nn=np.where(al>.02,n[...,:3]/np.maximum(al,.02),.5)
        # bleed colour outwards so mip levels keep clean edges
        mk=(al>.35).astype('f4');rgb*=mk;nn*=mk
        for r in (1,1,2,2,4,4,8,8,16,16,32,32,64):
            s=sum(np.roll(mk,d,(0,1)) for d in ((r,0),(-r,0),(0,r),(0,-r)));t=sum(np.roll(rgb,d,(0,1)) for d in ((r,0),(-r,0),(0,r),(0,-r)));q=sum(np.roll(nn,d,(0,1)) for d in ((r,0),(-r,0),(0,r),(0,-r)))
            new=(mk<.5)&(s>0);rgb=np.where(new,t/np.maximum(s,1),rgb);nn=np.where(new,q/np.maximum(s,1),nn);mk=np.where(new,1,mk)
        y,x=(i//4)*K,(i%4)*K;A[y:y+K,x:x+K,:3]=rgb;A[y:y+K,x:x+K,3:]=al;B[y:y+K,x:x+K]=np.where(mk>.5,nn,.5)
    save('foliage',A);save('foliage_n',B)
def wrap(m,fn,x,y,r,tile):
    for dx in (-tile,0,tile):
        for dy in (-tile,0,tile):
            if abs(x+dx)<tile/2+r and abs(y+dy)<tile/2+r:fn(m,x+dx,y+dy)
def fieldnoise(N,beta,seed,lo=1,hi=999):
    g=np.random.default_rng(seed);f=np.fft.fft2(g.normal(size=(N,N)));k=np.hypot(*np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N));k[0,0]=1
    a=np.real(np.fft.ifft2(f*np.where((k>=lo)&(k<=hi),k**(-beta/2),0)));a-=a.mean();return a/a.std()
def blob(m,x,y,z,r,col,seed,flat=.6,rough=.18):
    g=np.random.default_rng(seed);th=np.linspace(0,2*pi,19);ph=np.linspace(0,pi,11);w=g.normal(0,rough,(4,3))
    T,Q=np.meshgrid(th,ph);d=np.stack([sin(Q)*cos(T),sin(Q)*sin(T),cos(Q)],-1);k=1+sum(np.sin(d@(g.normal(0,2.4,3)*(i+1))+i)*rough/(i+1) for i in range(4))
    k[:,-1]=k[:,0];e=g.uniform(.65,1.2,2);P=d*k[...,None]*r*np.array([e[0],e[1],flat])@rot(0,0,g.uniform(0,6)).T+[x,y,z];m.grid(P,np.asarray(col)*(.86+.2*d[...,2:3]))
if 'ground' in what:
    K=1024;T=2.4;cam.data.ortho_scale=T;alb=[];nh=[]
    def base(m,h,colA,colB,amp,seed):
        n=257;f=fieldnoise(256,h,seed);f=np.pad(f,((0,1),(0,1)),'wrap');g=np.pad(fieldnoise(256,1.4,seed+1),((0,1),(0,1)),'wrap')
        x=np.linspace(-T/2,T/2,n);X,Y=np.meshgrid(x,x,indexing='ij');t=np.clip(.5+.28*g+.12*f,0,1)[...,None];m.grid(np.stack([X,Y,f*amp],-1),(colA*(1-t)+colB*t));return f
    def ground(kind):
        m=Mesh();g=np.random.default_rng(100+kind)
        if kind==0: # leaf litter
            base(m,2.6,hexc(0x2f2318),hexc(0x46352a),.02,21);pal=[hexc(h) for h in (0x7a4f28,0x5f3d22,0x8d6a34,0x6b5a30,0x4b3a22,0x9a6a30,0x5d6a30,0x74412a)]
            for i in range(1500):
                x,y=g.uniform(-T/2,T/2,2);R=rot(g.normal(0,.42),g.normal(0,.42),g.uniform(0,6.3));c=pal[g.integers(8)]*g.uniform(.6,1.15);L=g.uniform(.09,.24);z=.02+.045*i/1500;sd=g.uniform(0,9);sh=('oval','lance','oval','heart')[i%4]
                wrap(m,lambda m,a,b:leaf(m,[a,b,z],R,L,L*g.uniform(.24,.26),c,sh,seed=sd,curl=.28,vein=.2,na=7,nb=13),x,y,.26,T)
            for i in range(80):
                x,y=g.uniform(-T/2,T/2,2);a=g.uniform(0,6.3);L=g.uniform(.15,.6);w=g.normal(0,.05,(5,2));c=hexc(0x59442f)*g.uniform(.6,1.3);r=g.uniform(.003,.012)
                wrap(m,lambda m,p,q:tube(m,[[p+cos(a)*L*k/4+w[k,0],q+sin(a)*L*k/4+w[k,1],.075] for k in range(5)],r,r*.6,c),x,y,.7,T)
        if kind==1: # moss and low herbs
            base(m,2.4,hexc(0x2b3a1a),hexc(0x46582a),.03,31)
            for i in range(9000):
                x,y=g.uniform(-T/2,T/2,2);c=G[i%4]*g.uniform(.55,1.05);R=rot(g.uniform(.35,1.35),0,g.uniform(0,6.3));L=g.uniform(.03,.085);wrap(m,lambda m,a,b:leaf(m,[a,b,0],R,L,L*.17,c,'lance',na=3,nb=5,vein=.05,curl=.5),x,y,.09,T)
            for i in range(260):
                x,y=g.uniform(-T/2,T/2,2);c=G[i%4]*g.uniform(.55,.85);r0=g.uniform(0,6)
                for q in range(3):R=rot(.15,0,r0+q*2.09);L=.052;wrap(m,lambda m,a,b:leaf(m,[a,b,.055],R,L,L*.5,c,'heart',na=5,nb=7,vein=.2,curl=.2),x,y,.07,T)
            for i in range(130):
                x,y=g.uniform(-T/2,T/2,2);R=rot(g.normal(0,.3),g.normal(0,.3),g.uniform(0,6.3));c=hexc(0x7a5a30)*g.uniform(.6,1.1);L=g.uniform(.08,.17);wrap(m,lambda m,a,b:leaf(m,[a,b,.06],R,L,L*.25,c,'oval',vein=.2,na=7,nb=11),x,y,.2,T)
        if kind==2: # wet mud with half-sunk debris
            f=base(m,3.1,hexc(0x33291f),hexc(0x4d3f2f),.028,41)
            for i in range(260):
                x,y=g.uniform(-T/2,T/2,2);r=g.uniform(.006,.03)*(1+2*(i<14));c=hexc((0x5c5346,0x453d33,0x6d6250)[i%3])*g.uniform(.6,1);wrap(m,lambda m,a,b:blob(m,a,b,.0,r,c,i,.55),x,y,.12,T)
            for i in range(90):
                x,y=g.uniform(-T/2,T/2,2);R=rot(g.normal(0,.12),g.normal(0,.12),g.uniform(0,6.3));c=hexc((0x4a3a22,0x3a3420,0x5b4a28)[i%3])*g.uniform(.6,1.1);L=g.uniform(.08,.2);wrap(m,lambda m,a,b:leaf(m,[a,b,.028],R,L,L*.24,c,'oval',curl=.05,vein=.2,na=7,nb=11),x,y,.24,T)
            for i in range(26):
                x,y=g.uniform(-T/2,T/2,2);a=g.uniform(0,6.3);L=g.uniform(.4,1.1);w=np.cumsum(g.normal(0,.045,(9,2)),0);wrap(m,lambda m,p,q:tube(m,[[p+cos(a)*L*(k/8-.5)+w[k,0],q+sin(a)*L*(k/8-.5)+w[k,1],.012+.02*sin(k*.9)] for k in range(9)],.016,.006,hexc(0x4a3b2b)),x,y,.9,T)
        if kind==3: # strata rock
            n=513;f=np.pad(fieldnoise(512,3.6,51),((0,1),(0,1)),'wrap');q=np.pad(fieldnoise(512,3.0,52),((0,1),(0,1)),'wrap');d=np.pad(fieldnoise(512,3.4,53),((0,1),(0,1)),'wrap')
            s=f*1.9;st=np.floor(s)+np.clip((s-np.floor(s)-.12)/.3,0,1);crack=np.exp(-(np.abs(d)/.045)**1.3);z=.075*st+.014*q+.0016*np.pad(fieldnoise(512,1.6,57),((0,1),(0,1)),'wrap')-.05*crack
            x=np.linspace(-T/2,T/2,n);X,Y=np.meshgrid(x,x,indexing='ij');c=hexc(0x77756a)*(.78+.12*q+.05*f)[...,None]+np.clip(np.pad(fieldnoise(512,2.9,54),((0,1),(0,1)),'wrap')-.75,0,1)[...,None]*(hexc(0x5d7038)-hexc(0x77756a))*1.1
            m.grid(np.stack([X,Y,z],-1),c*(1-.55*crack)[...,None])
        if kind==4: # packed path
            base(m,2.3,hexc(0x5d4a34),hexc(0x7d6748),.012,61)
            for i in range(1500):
                x,y=g.uniform(-T/2,T/2,2);r=g.uniform(.006,.02)+(.03*g.uniform(.5,1) if i<120 else 0);c=hexc((0x857a68,0x6c6254,0x9a8c74,0x5a5146)[i%4])*g.uniform(.7,1.05);wrap(m,lambda m,a,b:blob(m,a,b,-r*.12,r,c,i,.5),x,y,.1,T)
            for i in range(160):
                x,y=g.uniform(-T/2,T/2,2);a=g.uniform(0,6.3);L=g.uniform(.06,.22);c=hexc(0xa58c50)*g.uniform(.6,1);wrap(m,lambda m,p,q:tube(m,[[p,q,.02],[p+cos(a)*L,q+sin(a)*L,.024]],.0025,.002,c,4),x,y,.24,T)
        o=show(m);a=shot(o,MC,K);n=shot(o,MN,K);p=shot(o,MP,K);bpy.data.objects.remove(o)
        h=p[...,2];lo,hi=np.percentile(h,[1,99.5]);h=np.clip((h-lo)/(hi-lo),0,1);return a[...,:3],np.dstack([n[...,0],n[...,1],h])
    for k in range(5):
        a,n=ground(k);alb.append(a);nh.append(n);print('ground',k)
    save('ground',np.concatenate(alb));save('ground_n',np.concatenate(nh))
if os.path.exists(OUT+'/_t.exr'):os.remove(OUT+'/_t.exr')
