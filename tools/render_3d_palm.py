#!/usr/bin/env python3
import math
import numpy as np
from PIL import Image

RES, UP = 256, 3
SKY_TOP=(40,78,110); SKY_MID=(80,140,176); SKY_BOT=(140,180,196); SUN=(255,240,190)
SAND=(216,192,138); TRUNK=(120,82,48); MIDRIB=(165,185,95); WING=(105,155,72); WING_D=(72,115,56); COCO=(178,128,80)
LIGHT=np.array([0.5,0.85,0.4]); LIGHT/=np.linalg.norm(LIGHT)
verts=[]; vcol=[]; faces=[]
def V(x,y,z,r,g,b): verts.append((x,y,z)); vcol.append((r,g,b)); return len(verts)-1
def mix(c,k): return tuple(min(255,v*k) for v in c)
# 树干
N=10; SEG=3; y0,y1=0.0,1.9; r0,r1=0.26,0.15
for s in range(SEG):
    yb=y0+(y1-y0)*s/SEG; yt=y0+(y1-y0)*(s+1)/SEG
    rb=r0+(r1-r0)*s/SEG; rt=r0+(r1-r0)*(s+1)/SEG
    lb=0.26*(s/SEG)**2; lt=0.26*((s+1)/SEG)**2
    ringB=[]; ringT=[]
    for i in range(N):
        a=2*math.pi*i/N
        k=0.8+0.2*math.sin(a*4+s)+0.14*math.sin(yb*14)
        ringB.append(V(rb*math.cos(a)+lb,yb,rb*math.sin(a),*mix(TRUNK,k)))
    for i in range(N):
        a=2*math.pi*i/N
        k=0.8+0.2*math.sin(a*4+s)+0.14*math.sin(yt*14)
        ringT.append(V(rt*math.cos(a)+lt,yt,rt*math.sin(a),*mix(TRUNK,k)))
    for i in range(N):
        j=(i+1)%N
        faces.append((ringB[i],ringB[j],ringT[j])); faces.append((ringB[i],ringT[j],ringT[i]))
# V 型宽叶
def addHalf(a,b,c,d): faces.append((a,b,c)); faces.append((a,c,d))
for k in range(7):
    th=2*math.pi*k/7+0.2
    dx,dz=math.cos(th),math.sin(th); px,pz=-math.sin(th),math.cos(th)
    def P2(t):
        x=dx*1.9*t; y=1.86+0.28*t-1.15*t*t; z=dz*1.9*t
        w=0.24*(1-t)+0.02*t; h=0.12*(1-t)+0.04*t
        mid=V(x,y,z,*MIDRIB)
        L=V(x+px*w,y-h,z+pz*w,*WING)
        R=V(x-px*w,y-h,z-pz*w,*WING_D)
        return (mid,L,R)
    pts=[P2(t) for t in (0,0.5,1.0)]
    for s in range(2):
        a,b=pts[s],pts[s+1]
        addHalf(a[0],b[0],b[1],a[1])
        addHalf(a[0],a[2],b[2],b[0])
# 椰子（更大、前置）
def sphere(cx,cy,cz,r):
    lat,lon=6,9; vs=[]
    for i in range(lat+1):
        th=math.pi*i/lat; st,ct=math.sin(th),math.cos(th)
        for j in range(lon):
            ph=2*math.pi*j/lon; k=0.85+0.15*math.sin(ph*3+i)
            vs.append(V(cx+r*st*math.cos(ph),cy+r*ct,cz+r*st*math.sin(ph),*mix(COCO,k)))
    for i in range(lat):
        for j in range(lon):
            a=vs[i*lon+j]; b=vs[i*lon+(j+1)%lon]; c=vs[(i+1)*lon+(j+1)%lon]; d=vs[(i+1)*lon+j]
            faces.append((a,b,c)); faces.append((a,c,d))
sphere(0.30,1.52,0.30,0.19); sphere(-0.30,1.46,0.30,0.19)
verts=np.array(verts,float); vcol=np.array(vcol,float)
vn=np.zeros_like(verts)
for (i,j,k) in faces:
    n=np.cross(verts[j]-verts[i],verts[k]-verts[i]); l=np.linalg.norm(n)
    if l<1e-9: continue
    n/=l; vn[i]+=n; vn[j]+=n; vn[k]+=n
for i in range(len(vn)):
    l=np.linalg.norm(vn[i]); vn[i]=vn[i]/l if l else np.array([0,1,0])
def render(yaw,pitch):
    cosY,sinY=math.cos(yaw),math.sin(yaw)
    R=np.array([[cosY,0,sinY],[0,1,0],[-sinY,0,cosY]])
    rv=verts@R.T; rn=vn@R.T
    dist=3.6; cam=np.array([0.0,1.05+dist*math.sin(pitch),dist*math.cos(pitch)])
    tgt=np.array([0.0,1.05,0.0]); fwd=tgt-cam; fwd/=np.linalg.norm(fwd)
    right=np.cross(fwd,[0,1,0]); right/=np.linalg.norm(right); upc=np.cross(right,fwd)
    f=1.3
    d=rv-cam; xc=d@right; yc=d@upc; zc=d@fwd
    px=RES/2+f*RES/2*(xc/zc); py=RES/2-f*RES/2*(yc/zc)
    img=Image.new('RGB',(RES,RES)); buf=img.load()
    for y in range(RES):
        t=y/RES
        if t<0.5: u=t/0.5; col=tuple(int(SKY_TOP[i]*(1-u)+SKY_MID[i]*u) for i in range(3))
        else: u=(t-0.5)/0.5; col=tuple(int(SKY_MID[i]*(1-u)+SKY_BOT[i]*u) for i in range(3))
        for x in range(RES): buf[x,y]=col
    # 太阳：实心盘 + 小晕
    sx0,sy0,Rr=44,38,11
    for y in range(RES):
        for x in range(RES):
            dd=(x-sx0)**2+(y-sy0)**2
            if dd<Rr*Rr: buf[x,y]=SUN
            elif dd<(Rr*1.9)**2:
                k=(1-math.sqrt(dd)/(Rr*1.9))*0.35
                buf[x,y]=tuple(int(buf[x,y][i]*(1-k)+SUN[i]*k) for i in range(3))
    d0=-cam; gy=RES/2-f*RES/2*((d0@upc)/(d0@fwd)); gyy=max(0,min(RES-1,int(gy)))
    # 地面：哈希噪点沙地
    def hash(x,y):
        h=(x*374761393+y*668265263)&0xffffffff
        h=((h>>13)^h)*1274126177 & 0xffffffff
        return (h^(h>>16))&0xffffffff
    for y in range(gyy,RES):
        for x in range(RES):
            n=hash(x,y)%100
            col=(194,168,114) if n<3 else ((204,178,124) if n<8 else SAND)
            buf[x,y]=col
    lit=np.zeros((len(vcol),3))
    for i in range(len(vcol)):
        br=0.48+0.52*max(0.0,float(rn[i]@LIGHT)); lit[i]=vcol[i]*br
    order=sorted(range(len(faces)), key=lambda fi: -((zc[faces[fi][0]]+zc[faces[fi][1]]+zc[faces[fi][2]])/3))
    for fi in order:
        i,j,k=faces[fi]
        a=(px[i],py[i]); b=(px[j],py[j]); c=(px[k],py[k])
        xmin=max(0,int(min(a[0],b[0],c[0]))); xmax=min(RES-1,int(max(a[0],b[0],c[0]))+1)
        ymin=max(0,int(min(a[1],b[1],c[1]))); ymax=min(RES-1,int(max(a[1],b[1],c[1]))+1)
        ca,cb,cc=lit[i],lit[j],lit[k]
        for yy in range(ymin,ymax+1):
            for xx in range(xmin,xmax+1):
                X,Y=xx+0.5,yy+0.5
                w0=(b[0]-a[0])*(Y-a[1])-(b[1]-a[1])*(X-a[0])
                w1=(c[0]-b[0])*(Y-b[1])-(c[1]-b[1])*(X-b[0])
                w2=(a[0]-c[0])*(Y-c[1])-(a[1]-c[1])*(X-c[0])
                if (w0>=0 and w1>=0 and w2>=0) or (w0<=0 and w1<=0 and w2<=0):
                    s=w0+w1+w2
                    if abs(s)<1e-9: continue
                    t0,t1,t2=w0/s,w1/s,w2/s
                    buf[xx,yy]=tuple(int(t0*ca[q]+t1*cb[q]+t2*cc[q]) for q in range(3))
    return img
img1=render(0.35,0.28); img2=render(1.9,0.28)
W=RES*2+20; combo=Image.new('RGB',(W,RES),(30,28,26))
combo.paste(img1,(0,0)); combo.paste(img2,(RES+20,0))
combo=combo.resize((W*UP,RES*UP),Image.NEAREST)
combo.save('palm-3d.png'); print('saved palm-3d.png')
