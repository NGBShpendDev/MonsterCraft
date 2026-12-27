# Grows trees, plants and rocks. Writes data/flora.bin and data/flora.json.
# Vertex layout: position f32x3, normal i8x4, uv f32x2, extra u8x4 (ao, sway, hue, card).
import numpy as np,json,sys,math
sin,cos,pi=np.sin,np.cos,np.pi
def nrm(v):return v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-9)
class Geo:
    def __init__(s):s.p=[];s.n=[];s.u=[];s.e=[];s.i=[];s.c=0
    def add(s,p,n,u,e,i):
        p=np.asarray(p,'f4').reshape(-1,3);s.p.append(p);s.n.append(np.asarray(n,'f4').reshape(-1,3));s.u.append(np.asarray(u,'f4').reshape(-1,2));s.e.append(np.asarray(e,'f4').reshape(-1,4));s.i.append(np.asarray(i,'i4').ravel()+s.c);s.c+=len(p)
    def done(s):
        if not s.c:return None
        return [np.concatenate(a) for a in (s.p,s.n,s.u,s.e,s.i)]
def grid(a,b,off=0):
    i=np.arange(a*b).reshape(a,b);return np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[:-1,:-1],i[1:,1:],i[1:,:-1]],-1)
def tube(g,pts,rad,sides=8,sway0=0,sway1=0,hue=.5,flute=None,ao0=1,ao1=1,scale=1.):
    pts=np.asarray(pts,'f8');n=len(pts);T=nrm(np.gradient(pts,axis=0));rad=np.broadcast_to(np.asarray(rad,'f8'),(n,)).copy()
    A=nrm(np.cross(T[0],[.13,.21,1.] if abs(T[0,1])>.5 else [0,1,0]));fr=[]
    for t in T:A=nrm(A-t*(A@t));fr.append((A,np.cross(t,A)))
    th=np.linspace(0,2*pi,sides+1);L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(pts,axis=0),axis=1))]
    P=np.zeros((n,sides+1,3));rr=rad[:,None]*np.ones(sides+1)
    if flute is not None:rr=flute(L,th,rr)
    for k in range(n):P[k]=pts[k]+rr[k][:,None]*(fr[k][0]*cos(th)[:,None]+fr[k][1]*sin(th)[:,None])
    du=np.gradient(P,axis=1);du[:,0]=du[:,-1]=P[:,1]-P[:,-2];dv=np.gradient(P,axis=0);N=nrm(np.cross(du,dv));c=P-pts[:,None];N*=np.sign((N*c).sum(-1,keepdims=True)+1e-9)
    wraps=max(1,round(float(rad.max())*2*pi/1.6*scale));U=np.stack(np.broadcast_arrays(th/(2*pi)*wraps,(L/1.6*scale)[:,None]),-1)
    t=(L/L[-1])[:,None]*np.ones(sides+1);E=np.stack([ao0+(ao1-ao0)*t,sway0+(sway1-sway0)*t,np.full_like(t,hue),np.zeros_like(t)],-1)
    ix=grid(n,sides+1);a,b,cc=P.reshape(-1,3)[ix.reshape(-1,3)[:,0]],P.reshape(-1,3)[ix.reshape(-1,3)[:,1]],P.reshape(-1,3)[ix.reshape(-1,3)[:,2]]
    f=np.cross(b-a,cc-a);flip=((f*N.reshape(-1,3)[ix.reshape(-1,3)[:,0]]).sum(-1).sum()<0);ix=ix.reshape(-1,3)
    if flip:ix=ix[:,::-1]
    g.add(P,N,U,E,ix)
CELL=.25;PAD=.004
def card(g,base,up,right,w,h,cell,centre,sway,hue,ao,bend=.12,seg=2,puff=.75,anchor='bottom',sh0=None):
    up=nrm(np.asarray(up,'f8'));right=nrm(np.asarray(right,'f8')-up*(np.dot(right,up)));out=np.cross(right,up);base=np.asarray(base,'f8')
    cx,cy=cell%4*CELL,cell//4*CELL;P=[];U=[];E=[];N=[]
    for j in range(seg+1):
        t=j/seg
        for i in range(3):
            s=i-1;y=t if anchor=='bottom' else 1-t
            q=base+up*(h*(t if anchor=='bottom' else -(1-t)))+right*(s*w*.5)-out*(bend*h*(t*t if anchor=='bottom' else 0)+bend*.55*w*abs(s))
            P.append(q);U.append([cx+PAD+(CELL-2*PAD)*(s*.5+.5),1-(cy+PAD+(CELL-2*PAD)*(1-t))]);d=nrm(q-np.asarray(centre));N.append(nrm(d*puff+out*(1-puff)*np.sign(np.dot(out,d)+1e-6)+[0,.22,0]))
            E.append([ao,sway*(.55+.45*(t if anchor=='bottom' else 1-t)),hue,1])
    g.add(P,N,U,E,grid(seg+1,3))
def path(p,d,L,n,rng,wander=.12,up=0,grav=0):
    d=nrm(np.asarray(d,'f8'));out=[np.asarray(p,'f8')]
    for k in range(n):d=nrm(d+rng.normal(0,wander,3)+[0,up-grav*k/n,0]);out.append(out[-1]+d*L/n)
    return np.array(out),d
def around(rng):v=rng.normal(size=3);return nrm(v)
def cluster(g,rng,p,d,centre,R,size,cells,n,sway,ao_c,flat=.0,seg=1,top=None):
    for k in range(n):
        o=around(rng)*R*rng.uniform(.3,1)*np.array([1,.6-flat*.4,1]);q=p+o;v=nrm(nrm(q-centre)*.7+around(rng)*.75+np.asarray(d)*.4+[0,.25,0]);r=around(rng);s=size*rng.uniform(.75,1.2)
        dd=np.linalg.norm((q-centre))/ (ao_c+1e-6);ao=np.clip(.32+.68*dd**1.5+.14*(q[1]-centre[1])/(ao_c+1e-6),.22,1)
        card(g,q-v*s*.4,v,r,s,s,cells[rng.integers(len(cells))],centre,sway,rng.uniform(0,1),ao,seg=seg)
def buttress(k,depth,h,phase=0,sharp=5):
    def f(L,th,r):
        lob=(np.abs(cos((th+phase)*k/2))**sharp)[None];fall=np.exp(-L/h)[:,None];wob=1+.22*sin(th*3+phase)[None]
        return r*(1+.55*fall)+r[0]*depth*lob*fall**1.35*wob
    return f
def moss(g,rng,p,L,sway=.7):
    r=around(rng)*[1,0,1]
    for a in (0,1.6):
        q=np.array([r[0]*cos(a)-r[2]*sin(a),0,r[0]*sin(a)+r[2]*cos(a)]);card(g,p,[0,1,0],q,L*.62,L,6,p+[0,-L,0],sway,rng.uniform(),.72,bend=0,seg=1,anchor='top',puff=.4)
def cypress(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();pts,_=path([0,-.6,0],[rng.normal(0,.03),1,rng.normal(0,.03)],H,16 if lod<1 else 7,rng,.018);t=np.linspace(0,1,len(pts));R=.034*H
    tube(b,pts,R*(1-t)**.75*.82+.03,30 if lod<1 else 10,0,.16,rng.uniform(),buttress(9,1.05,H*.095,rng.uniform(0,6),3.4) if lod<2 else None,.6,1)
    crown=np.array([pts[-1][0]*.8,H*.7,pts[-1][2]*.8]);nb=26 if lod<1 else 17
    for i in range(nb):
        f=.36+.62*((i+.5)/nb)**.9;p=pts[0]+(pts[min(len(pts)-1,int(f*(len(pts)-1)))]-pts[0]);a=i*2.4+rng.normal(0,.35);L=H*(.30*(1-((f-.55)/.52)**2*.55 if f>.55 else .84+(f-.36)*.5))*rng.uniform(.75,1.1)*(1.12-f*.55)
        q,d=path(p,[cos(a),.25,sin(a)],L,6,rng,.1,.02,-.02)
        if lod<1:tube(b,q,np.linspace(R*.24*(1.1-f),.02,7),6,.12,.45,.5,None,.7,.9)
        elif i%2==0:tube(b,q[::3],np.linspace(R*.24*(1.1-f),.03,3),4,.12,.45)
        m=9 if lod<1 else 4
        for k in range(m):
            s=.34+.66*(k+.6)/m;c=q[0]+(q[min(6,int(s*6))]-q[0]);side=(1 if k%2 else -1)*rng.uniform(.5,1.15);v=nrm(np.array([cos(a+side),rng.uniform(-.12,.22),sin(a+side)]));S=H*(.115 if lod<1 else .17)*rng.uniform(.8,1.2)
            up=np.array([rng.normal(0,.35),1,rng.normal(0,.35)]);card(l,c-v*S*.1,v,np.cross(v,up),S*.95,S*1.35,0,crown-[0,H*.18,0],.62,rng.uniform(),np.clip(.42+.58*s,.3,1),bend=.16,seg=2 if lod<1 else 1)
            if lod<1 and k%2:card(l,c,nrm(v+[0,.35,0]),np.cross(v,up)+[0,.6,0],S*.8,S*1.1,0,crown-[0,H*.18,0],.62,rng.uniform(),.7,seg=1)
        for k in range((3 if lod<1 else 1) if rng.uniform()<.78 else 0):moss(l,rng,q[2+k*2 if lod<1 else 4]+[0,-.03,0],H*rng.uniform(.06,.15))
    if lod<1:
        for k in range(9):
            a=rng.uniform(0,6.3);r=R*rng.uniform(3,7);h=H*rng.uniform(.02,.055);z=np.array([[cos(a)*r,-.5,sin(a)*r]]*5)+np.c_[np.zeros(5),np.linspace(0,h+.5,5),np.zeros(5)]+rng.normal(0,.03,(5,3));tube(b,z,[h*.34,h*.27,h*.2,h*.14,.015],8)
    return b,l
def kapok(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();pts,_=path([0,-.8,0],[rng.normal(0,.04),1,rng.normal(0,.04)],H*.68,15 if lod<1 else 6,rng,.02);t=np.linspace(0,1,len(pts));R=.036*H
    tube(b,pts,R*(1-.42*t),36 if lod<1 else 10,0,.08,rng.uniform(),buttress(5,2.7,H*.075,rng.uniform(0,6),13) if lod<2 else None,.5,1)
    top=pts[-1];crown=top+[0,H*.13,0]
    nb=9 if lod<1 else 7
    for i in range(nb):
        a=i*2*pi/nb+rng.normal(0,.25);L=H*rng.uniform(.24,.36);q,d=path(top-[0,H*rng.uniform(0,.1),0],[cos(a),rng.uniform(.35,.95),sin(a)],L,7,rng,.12,.02)
        tube(b,q,np.linspace(R*.42,R*.12,8),9 if lod<1 else 4,.08,.3,.5,None,.7,.9)
        for j in range(4 if lod<1 else 2):
            e,dd=path(q[3+j],nrm(d+around(rng)*.8+[0,.25,0]),L*.5,4,rng,.14)
            if lod<1:tube(b,e,np.linspace(R*.13,.03,5),5,.3,.5)
            cluster(l,rng,e[-1],dd,crown-[0,H*.1,0],H*.075,H*(.105 if lod<1 else .16),[1,2,2],10 if lod<1 else 5,.6,H*.36,.3)
        cluster(l,rng,q[-1],d,crown-[0,H*.1,0],H*.085,H*(.11 if lod<1 else .17),[1,2],11 if lod<1 else 6,.6,H*.36,.3)
        if lod<1 and i%2==0:
            p=q[4]
            for s in (0,1):card(l,p+[s*.3,0,0],[0,1,0],[cos(a+s),0,sin(a+s)],1.2,H*rng.uniform(.14,.24),7,p-[0,5,0],.8,rng.uniform(),.7,bend=0,anchor='top',puff=.4)
    if lod<1:
        for k in range(7):  # lianas and climbers
            a=rng.uniform(0,6.3);h=H*rng.uniform(.1,.5);r=R*1.12;p=pts[min(14,int(h/(H*.68)*15))]+[cos(a)*r,0,sin(a)*r];card(l,p,[0,1,0],[-sin(a),0,cos(a)],1.5,3.6,7,p-[cos(a),1,sin(a)],.15,rng.uniform(),.75,bend=0,anchor='top')
    return b,l
def broad(seed,H,lod,cells=(1,2,14)):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();lean=rng.normal(0,.12,2);pts,d0=path([0,-.4,0],[lean[0],1,lean[1]],H*.52,9 if lod<1 else 5,rng,.07);t=np.linspace(0,1,len(pts));R=.03*H
    tube(b,pts,R*(1-.4*t),18 if lod<1 else 8,0,.12,rng.uniform(),buttress(5,.9,H*.05,rng.uniform(0,6),3) if lod<2 else None,.55,1);crown=pts[-1]+[0,H*.2,0]
    for i in range(7 if lod<1 else 5):
        a=i*2.4+rng.normal(0,.3);q,d=path(pts[-1-(i%3)],[cos(a)*.9,rng.uniform(.5,1.3),sin(a)*.9],H*rng.uniform(.26,.42),6,rng,.13,.03);tube(b,q,np.linspace(R*.5,.03,7),7 if lod<1 else 4,.12,.4)
        cluster(l,rng,q[-1],d,crown-[0,H*.1,0],H*.12,H*(.17 if lod<1 else .26),cells,15 if lod<1 else 8,.65,H*.34)
        cluster(l,rng,q[3],d,crown-[0,H*.1,0],H*.11,H*(.15 if lod<1 else .24),cells,7 if lod<1 else 3,.55,H*.34)
    return b,l
def mangrove(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();hub=np.array([0,H*.27,0]);pts,_=path(hub-[0,.2,0],[rng.normal(0,.2),1,rng.normal(0,.2)],H*.34,6,rng,.09);R=.026*H;tube(b,pts,np.linspace(R*1.2,R*.8,7),12 if lod<1 else 6,0,.1)
    for i in range(17 if lod<1 else 8):
        a=i*2.4+rng.normal(0,.3);r=H*rng.uniform(.13,.34);y=H*rng.uniform(.2,.42);u=np.linspace(0,1,8 if lod<1 else 4);w=rng.normal(0,.12)
        q=np.stack([cos(a+w*u)*r*u**.75,y-(y+.9)*u**2.3,sin(a+w*u)*r*u**.75],-1);tube(b,q,np.linspace(R*.5,R*.24,len(u)),7 if lod<1 else 4,0,0,rng.uniform(),None,.9,.6)
    crown=pts[-1]+[0,H*.18,0]
    for i in range(9 if lod<1 else 6):
        a=i*2.4+rng.normal(0,.3);q,d=path(pts[-1-i%3],[cos(a),rng.uniform(.25,.95),sin(a)],H*rng.uniform(.28,.46),6,rng,.16,.03);tube(b,q,np.linspace(R*.5,.025,7),6 if lod<1 else 4,.1,.4)
        cluster(l,rng,q[-1],d,crown-[0,H*.12,0],H*.13,H*(.18 if lod<1 else .28),[3],13 if lod<1 else 6,.6,H*.38,.4);cluster(l,rng,q[3],d,crown-[0,H*.12,0],H*.1,H*(.15 if lod<1 else .24),[3],6 if lod<1 else 3,.5,H*.38,.4)
    return b,l
def palm(seed,H,lod,cell=5):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();lean=rng.normal(0,.16,2);pts,_=path([0,-.4,0],[lean[0],1,lean[1]],H,10 if lod<1 else 5,rng,.045,.05);tube(b,pts,np.linspace(.024*H,.013*H,len(pts)),10 if lod<1 else 6,0,.25,.9,None,.7,1)
    top=pts[-1];n=19 if lod<1 else 11
    for i in range(n):
        a=i*2.4;e=1.15-1.75*(i/n);L=H*.36*rng.uniform(.85,1.1);u=np.linspace(0,1,7 if lod<1 else 4);d=np.array([cos(a),0,sin(a)]);c=top[None]+d[None]*(L*u*cos(e)*(1-.12*u))[:,None]+np.array([0,1,0])[None]*(L*(u*sin(e)-.55*u*u))[:,None]
        r=np.array([-sin(a),0,cos(a)]);w=L*.27;P=[];U=[];N=[];E=[];cx,cy=cell%4*CELL,cell//4*CELL
        T=nrm(np.gradient(c,axis=0))
        for j in range(len(u)):
            nn=np.cross(r,T[j]);nn*=np.sign(nn[1]+1e-6)
            for s in (-1,0,1):P.append(c[j]+r*s*w-nn*abs(s)*w*.32);U.append([cx+PAD+(CELL-2*PAD)*(s*.5+.5),1-(cy+PAD+(CELL-2*PAD)*(1-u[j]))]);N.append(nrm(nn+r*s*.4));E.append([.5+.5*u[j],.3+.7*u[j],(i*.37)%1,1])
        l.add(P,N,U,E,grid(len(u),3))
    return b,l
def dead(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();pts,_=path([0,-.5,0],[rng.normal(0,.12),1,rng.normal(0,.12)],H*.8,11 if lod<1 else 5,rng,.12);R=.042*H;tube(b,pts,np.linspace(R,.05,len(pts)),18 if lod<1 else 7,0,.1,.1,buttress(6,1.2,H*.07,1,4) if lod<2 else None,.5,1)
    def br(p,d,L,r,n):
        q,e=path(p,d,L,6,rng,.24,.02);tube(b,q,np.linspace(r,r*.3,7),6 if lod<1 else 4,.1,.3,.1)
        if n and lod<2:
            for k in range(2):br(q[3+k],nrm(e+around(rng)*.9),L*.55,r*.45,n-1)
        if rng.uniform()<.6:moss(l,rng,q[4],H*rng.uniform(.08,.17))
    for i in range(8 if lod<1 else 5):a=i*2.4;br(pts[len(pts)//2+(i%(len(pts)//2))],[cos(a),rng.uniform(.1,.9),sin(a)],H*rng.uniform(.2,.36),R*.36,1 if lod<1 else 0)
    return b,l
def rosette(cell,n,L,W,e0,e1,droop,seg=5,stem=0,seed=1,ao0=.35):
    def f(seed2,H,lod):
        rng=np.random.default_rng(seed+seed2);b,l=Geo(),Geo();m=n if lod<1 else max(4,n*5//9);sg=seg if lod<1 else 2
        for i in range(m):
            a=i*2.4+rng.normal(0,.2);e=e0+(e1-e0)*i/m;LL=L*H*rng.uniform(.8,1.15);u=np.linspace(0,1,sg+1);d=np.array([cos(a),0,sin(a)]);b0=d*.04*H+[0,0,0]
            if stem:
                hs=stem*H*rng.uniform(.7,1.2);top=d*hs*cos(e+.35)+[0,hs*sin(e+.35),0];tube(b,[[0,-.05,0],top*.55+[0,.05*H,0],top],[.018*H,.014*H,.01*H],5,0,.5,.9);b0=top;e2=e-.95
            else:e2=e
            c=b0+d*(LL*u*cos(e2))[:,None]+np.array([0,1,0])*(LL*(u*sin(e2)-droop*u*u))[:,None];r=np.array([-sin(a),0,cos(a)]);T=nrm(np.gradient(c,axis=0));P=[];U=[];N=[];E=[];cx,cy=cell%4*CELL,cell//4*CELL
            for j in range(sg+1):
                nn=np.cross(r,T[j]);nn*=np.sign(nn[1]+1e-6)
                for s in (-1,0,1):P.append(c[j]+r*s*W*H*.5+nn*abs(s)*W*H*.09);U.append([cx+PAD+(CELL-2*PAD)*(s*.5+.5),1-(cy+PAD+(CELL-2*PAD)*(1-u[j]))]);N.append(nrm(nn+[0,.35,0]));E.append([ao0+(1-ao0)*u[j],.15+.85*u[j],(i*.37+seed2*.1)%1,1])
            l.add(P,N,U,E,grid(sg+1,3))
        return b,l
    return f
def cross(cell,n,W,HH,puff=.5,spread=.1):
    def f(seed,H,lod):
        rng=np.random.default_rng(seed);b,l=Geo(),Geo()
        for i in range(n if lod<1 else 2):a=i*pi/(n if lod<1 else 2)+rng.normal(0,.1);o=rng.normal(0,spread*H,3)*[1,0,1];card(l,o-[0,.04*H,0],[rng.normal(0,.1),1,rng.normal(0,.1)],[cos(a),0,sin(a)],W*H,HH*H,cell,[0,-.3*H,0],.8,rng.uniform(),.85,bend=.05,seg=2,puff=puff)
        return b,l
    return f
def bush(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();c=np.array([0,H*.2,0])
    for i in range(22 if lod<1 else 9):v=nrm(np.array([rng.normal(),abs(rng.normal())*.8+.12,rng.normal()]));card(l,v*H*.06,v+[0,.25,0],around(rng),H*rng.uniform(.7,1),H*rng.uniform(.75,1.1),(14,14,1)[i%3],c,.6,rng.uniform(),.45+.4*v[1]+rng.uniform(0,.15))
    return b,l
def lily(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo()
    for i in range(7):
        a=rng.uniform(0,6.3);r=H*rng.uniform(0,1.25)*(i>0);s=H*rng.uniform(.28,.52);p=np.array([cos(a)*r,.012*i+.02,sin(a)*r]);q=rng.uniform(0,6.3);x=np.array([cos(q),0,sin(q)])*s;z=np.array([-sin(q),0,cos(q)])*s
        P=[];U=[]
        for j in range(3):
            for k in range(3):P.append(p+x*(k-1)+z*(j-1)+[0,.03*s*((k!=1)+(j!=1)),0]);U.append([PAD+(CELL-2*PAD)*k/2,1-(.75+PAD+(CELL-2*PAD)*(1-j/2))])
        l.add(P,np.tile([0,1,0],(9,1)),U,np.tile([1,.06,rng.uniform(),1],(9,1)),grid(3,3))
    if seed%2==0:card(l,[0,.0,0],[0,1,0],[1,0,0],H*.5,H*.5,13,[0,-1,0],.1,.5,1,seg=1);
    return b,l
def rock(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();a,c=(40,26) if lod<1 else (14,9);th=np.linspace(0,2*pi,a+1);ph=np.linspace(.001,pi-.001,c);T,Q=np.meshgrid(th,ph);d=np.stack([sin(Q)*cos(T),cos(Q),sin(Q)*sin(T)],-1)
    k=np.ones(T.shape)
    for i in range(16):v=around(rng);h=rng.uniform(.66,.95);s=d@v;k=np.minimum(k,np.where(s>.05,h/np.maximum(s,.05),9))
    for i in range(7):v=rng.normal(0,2.2+i*1.7,3);k+=sin(d@v+rng.uniform(0,6))*.045/(1+i*.55)
    k[:,-1]=k[:,0];P=d*k[...,None]*H*.62*np.array([rng.uniform(.9,1.5),rng.uniform(.65,1.05),rng.uniform(.9,1.4)])+[0,H*.24,0]
    du=np.gradient(P,axis=1);du[:,0]=du[:,-1]=P[:,1]-P[:,-2];N=nrm(np.cross(np.gradient(P,axis=0),du));N*=np.sign((N*d).sum(-1,keepdims=True)+1e-9);E=np.zeros(P.shape[:2]+(4,));E[...,0]=np.clip(.45+P[...,1]/H*.75,.3,1);E[...,2]=rng.uniform()
    ix=grid(c,a+1).reshape(-1,3)[:,::-1]
    v=P.reshape(-1,3);f=np.cross(v[ix[:,1]]-v[ix[:,0]],v[ix[:,2]]-v[ix[:,0]])
    if (f*d.reshape(-1,3)[ix[:,0]]).sum()<0:ix=ix[:,::-1]
    b.add(P,N,np.stack([T/pi,Q/pi],-1),E,ix);return b,l
def log(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo();L=H*2.6;p=np.stack([np.linspace(-L,L,14),H*.3+.06*H*sin(np.linspace(0,5,14)+seed),.1*H*sin(np.linspace(0,3,14))],-1);r=H*.36*(1+.12*sin(np.linspace(0,9,14)));r[0]=r[-1]=.02;p[0]=p[1]+[.02,0,0];p[-1]=p[-2]-[.02,0,0]
    tube(b,p,r,16 if lod<1 else 8,0,0,.4,None,.75,.75)
    for i in range(7 if lod<1 else 3):x=rng.uniform(-L*.8,L*.8);card(l,[x,H*.55,rng.normal(0,.1)],[rng.normal(0,.4),1,rng.normal(0,.4)],around(rng),H*.9,H*.9,(4,14,15)[i%3],[x,0,0],.4,rng.uniform(),.9)
    return b,l
def root(seed,H,lod):
    rng=np.random.default_rng(seed);b,l=Geo(),Geo()
    for i in range(5):
        a=i*1.25+rng.normal(0,.2);u=np.linspace(0,1,10);L=H*rng.uniform(1.2,2.4);q=np.stack([cos(a+.5*sin(u*3+i))*L*u,H*.34*np.abs(sin(u*pi*1.6+.3))*(1-u)-.12,sin(a+.5*sin(u*3+i))*L*u],-1);tube(b,q,np.linspace(.13*H,.03*H,10),8 if lod<1 else 5)
    return b,l
kinds=dict(cypress=(cypress,[24,20,28]),kapok=(kapok,[34,28]),broad=(broad,[13,10,16]),mangrove=(mangrove,[8.5,6.5]),palm=(palm,[9,7]),dead=(dead,[12,9]),
  fern=(rosette(4,13,1,.42,1.15,.35,.75),[1.1,.8]),ear=(rosette(8,9,.62,.52,1.3,.45,.3,4,.75,3),[1.7,1.2]),banana=(rosette(9,8,1.15,.4,1.4,.75,.8,6,0,5),[2.6,2]),palmetto=(rosette(5,16,1,.42,1.4,.15,.42,5,0,7),[1.7,1.2]),
  bush=(bush,[1.5,1.1]),reed=(cross(10,4,1,1,.3,.2),[2.1]),flower=(cross(13,3,1,1),[.85]),herb=(cross(15,3,1,1),[.75]),tuft=(cross(11,3,1.1,.8,.2,.16),[.9]),lily=(lily,[1.3,1]),rock=(rock,[1,1.3,1.1]),log=(log,[1]),root=(root,[1.2]))
buf=bytearray();man={}
def put(a):
    while len(buf)%4:buf.append(0)
    o=len(buf);buf.extend(a.tobytes());return o
for k,(fn,hs) in kinds.items():
    man[k]=[]
    for v,H in enumerate(hs):
        lods=[]
        for lod in (0,1):
            parts={}
            for name,g in zip(('bark','leaf'),fn(v*7+3+len(k),H,lod)):
                d=g.done()
                if d is None:continue
                p,n,u,e,i=d;n8=np.zeros((len(n),4),'i1');n8[:,:3]=np.clip(np.round(nrm(n)*127),-127,127)
                parts[name]=dict(v=len(p),i=len(i),p=put(p),n=put(n8),u=put(u),e=put((np.clip(e,0,1)*255).astype('u1')),x=put(i.astype('u4')))
            lods.append(parts)
        man[k].append(dict(h=H,lod=lods))
        print(k,v,[{a:b['i']//3 for a,b in L.items()} for L in lods])
open('data/flora.bin','wb').write(buf);json.dump(man,open('data/flora.json','w'));print(len(buf)>>10,'KB')
