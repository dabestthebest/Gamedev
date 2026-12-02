def lum(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
for n,v in [('--positive','#35dda4'),('--negative','#D55E00'),('--warning','#f99060'),('--info','#56B4E9'),('--info trit','#CC79A7'),('--active','#F0E442'),('--done','#009E73'),('--gold','#f2c14e'),('--text','#e8eef2'),('--text-dim','#9fb0bf')]:
    print(f"{n:12s} {v} panel {cr(v,'#2a3a4c'):.2f} bg {cr(v,'#1b2633'):.2f}")
