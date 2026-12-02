def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)
cols={'positive':'#35dda4','neg_art':'#e03c31','neg_ui':'#D55E00','warn_art':'#f99060','warn_ui':'#E69F00','info':'#56B4E9','active':'#F0E442','done':'#009E73','gold':'#f2c14e','tri_info':'#CC79A7','good_blue':'#0072B2','good_new':'#5AA0FF','grey':'#CCCCCC','text':'#e8eef2','textdim':'#9fb0bf'}
for k,v in cols.items():
    print(f"{k:10s} {v}  panel {cr(v,'#2a3a4c'):.2f}  bg {cr(v,'#1b2633'):.2f}")
