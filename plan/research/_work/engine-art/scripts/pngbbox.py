# Minimal PNG (8-bit RGBA, non-interlaced) alpha bounding box and per-row extent.
import sys, zlib, struct
def load(path):
    data=open(path,'rb').read()
    assert data[:8]==b'\x89PNG\r\n\x1a\n'
    pos=8; idat=b''; w=h=None; trns=b''; ct=6
    while pos<len(data):
        ln,=struct.unpack('>I',data[pos:pos+4]); typ=data[pos+4:pos+8]; body=data[pos+8:pos+8+ln]; pos+=12+ln
        if typ==b'IHDR': w,h,bd,ct,_,_,il=struct.unpack('>IIBBBBB',body); assert bd==8 and ct in (3,6) and il==0, (bd,ct,il)
        elif typ==b'IDAT': idat+=body
        elif typ==b'tRNS': trns=body
    raw=zlib.decompress(idat); bpp=4 if ct==6 else 1; stride=w*bpp; out=[]; prev=bytearray(stride); i=0
    for y in range(h):
        f=raw[i]; i+=1; line=bytearray(raw[i:i+stride]); i+=stride
        for x in range(stride):
            a=line[x-bpp] if x>=bpp else 0; b=prev[x]; c=prev[x-bpp] if x>=bpp else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+b)&255
            elif f==3: line[x]=(line[x]+((a+b)>>1))&255
            elif f==4:
                p=a+b-c; pa=abs(p-a); pb=abs(p-b); pc=abs(p-c)
                pr=a if pa<=pb and pa<=pc else (b if pb<=pc else c)
                line[x]=(line[x]+pr)&255
        out.append(line); prev=line
    if ct==3:
        out=[bytearray(b for v in r for b in (0,0,0,(trns[v] if v<len(trns) else 255))) for r in out]
    return w,h,out
for path in sys.argv[1:]:
    w,h,rows=load(path)
    ys=[];xs=[]
    widest=(0,None)
    for y,r in enumerate(rows):
        opaque=[x for x in range(w) if r[x*4+3]>16]
        if opaque:
            ys.append(y); xs+= [opaque[0],opaque[-1]]
            span=opaque[-1]-opaque[0]+1
            if span>widest[0]: widest=(span,y)
    print(path.split('/')[-1], 'img',w,'x',h,'bbox x',min(xs),'-',max(xs),'y',min(ys),'-',max(ys),'size',max(xs)-min(xs)+1,'x',max(ys)-min(ys)+1,'widest row',widest)
