# Palette hue histogram of indexed PNGs (PLTE chunk), weighted by pixel use.
import sys, zlib, struct, colorsys
def chunks(path):
    data=open(path,'rb').read(); pos=8
    while pos<len(data):
        ln,=struct.unpack('>I',data[pos:pos+4]); typ=data[pos+4:pos+8]; body=data[pos+8:pos+8+ln]; pos+=12+ln
        yield typ, body
def analyse(path):
    plte=None; idat=b''; trns=b''; w=h=0; ct=None
    for t,b in chunks(path):
        if t==b'IHDR': w,h,bd,ct,_,_,_=struct.unpack('>IIBBBBB',b)
        elif t==b'PLTE': plte=b
        elif t==b'tRNS': trns=b
        elif t==b'IDAT': idat+=b
    if ct!=3: return None
    raw=zlib.decompress(idat); stride=w; i=0; prev=bytearray(stride); counts={}
    for y in range(h):
        f=raw[i]; i+=1; line=bytearray(raw[i:i+stride]); i+=stride
        for x in range(stride):
            a=line[x-1] if x>=1 else 0; bb=prev[x]; c=prev[x-1] if x>=1 else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+bb)&255
            elif f==3: line[x]=(line[x]+((a+bb)>>1))&255
            elif f==4:
                p=a+bb-c; pa=abs(p-a); pb=abs(p-bb); pc=abs(p-c)
                pr=a if pa<=pb and pa<=pc else (bb if pb<=pc else c); line[x]=(line[x]+pr)&255
        for v in line:
            alpha=trns[v] if v<len(trns) else 255
            if alpha>16: counts[v]=counts.get(v,0)+1
        prev=line
    bins={}
    tot=sum(counts.values())
    for v,n in counts.items():
        r,g,b=plte[3*v],plte[3*v+1],plte[3*v+2]
        hh,ll,ss=colorsys.rgb_to_hls(r/255,g/255,b/255)
        if ss<0.12: key='grey'
        else: key=int(hh*360)//10*10
        bins[key]=bins.get(key,0)+n
    top=sorted(bins.items(), key=lambda kv:-kv[1])[:8]
    return len(plte)//3, ' '.join(f'{k}:{100*n//tot}%' for k,n in top)
for p in sys.argv[1:]:
    print(p.split('/')[-1], analyse(p))
