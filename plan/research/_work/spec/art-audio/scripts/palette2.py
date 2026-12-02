import sys, colorsys
sys.path.insert(0,'/home/dabest/gamedev/plan/research/_work/spec/art-audio/scripts')
import importlib.util
spec=importlib.util.spec_from_file_location('p','/home/dabest/gamedev/plan/research/_work/spec/art-audio/scripts/palette.py')
# re-implement quickly to get per-entry counts
import zlib, struct
def entries(path):
    data=open(path,'rb').read(); pos=8; plte=None; idat=b''; trns=b''
    while pos<len(data):
        ln,=struct.unpack('>I',data[pos:pos+4]); t=data[pos+4:pos+8]; b=data[pos+8:pos+8+ln]; pos+=12+ln
        if t==b'IHDR': w,h,bd,ct,_,_,_=struct.unpack('>IIBBBBB',b)
        elif t==b'PLTE': plte=b
        elif t==b'tRNS': trns=b
        elif t==b'IDAT': idat+=b
    raw=zlib.decompress(idat); i=0; prev=bytearray(w); counts={}
    for y in range(h):
        f=raw[i]; i+=1; line=bytearray(raw[i:i+w]); i+=w
        for x in range(w):
            a=line[x-1] if x else 0; bb=prev[x]; c=prev[x-1] if x else 0
            if f==1: line[x]=(line[x]+a)&255
            elif f==2: line[x]=(line[x]+bb)&255
            elif f==3: line[x]=(line[x]+((a+bb)>>1))&255
            elif f==4:
                p=a+bb-c; pa=abs(p-a); pb=abs(p-bb); pc=abs(p-c)
                line[x]=(line[x]+(a if pa<=pb and pa<=pc else (bb if pb<=pc else c)))&255
        for v in line:
            if (trns[v] if v<len(trns) else 255)>16: counts[v]=counts.get(v,0)+1
        prev=line
    out=[]
    for v,n in counts.items():
        r,g,b=plte[3*v:3*v+3]; hh,ll,ss=colorsys.rgb_to_hls(r/255,g/255,b/255)
        out.append((n,hh*360,ss,ll,'#%02x%02x%02x'%(r,g,b)))
    return out
for p in sys.argv[1:]:
    es=entries(p); tot=sum(e[0] for e in es)
    groups={}
    for n,hh,ss,ll,hx in es:
        k=('G' if ss<0.12 else ('S' if ss<0.55 else 'V'), int(hh)//6*6)
        g=groups.setdefault(k,[0,[]]); g[0]+=n; g[1].append((n,hx,round(ss,2),round(ll,2)))
    print('==',p.split('/')[-1])
    for k,(n,lst) in sorted(groups.items(), key=lambda kv:-kv[1][0])[:7]:
        lst.sort(reverse=True)
        print('  ',k, f'{100*n/tot:.1f}%', lst[:3])
