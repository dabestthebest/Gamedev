def lum(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=0.03928 else ((x+0.055)/1.055)**2.4 for x in c]
    return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]
def cr(a,b):
    la,lb=sorted([lum(a),lum(b)],reverse=True); return (la+0.05)/(lb+0.05)
fills={
 'CityCenter':'#8a8f98','Campus':'#3f7fd1','HolySite':'#d9c36a','Encampment':'#b03a2e','Theater':'#8e5bb5','Commercial':'#e0a526','Harbor':'#2a8fb8','EntComplex':'#59a84b','Industrial':'#d9772b','Aqueduct':'#6fb3c9',
 'Ancient':'#8b5a2b','Classical':'#a67c2e','Medieval':'#4f7a3a','Renaissance':'#2f7a8a','IndustrialEra':'#55607a','Modern':'#7b3f8c',
 'Tradition':'#b8862b','Liberty':'#2f86c9','Honor':'#b23a2e','Piety':'#d9c36a','Commerce':'#2e8b57','Rationalism':'#6a4fb3',
 'pantheon':'#8c6d4f','founder':'#f2c14e','follower':'#3f7fd1','worship':'#d9c36a','enhancer':'#8e5bb5','default':'#55607a',
 'Buddhism':'#F2C14E','Hinduism':'#F28C28','Taoism':'#20B2AA','neg_e03c31_on_panel':'#e03c31'}
for k,v in fills.items():
    print(f"{k:22s} {v} white {cr(v,'#ffffff'):.2f} dark {cr(v,'#1b2633'):.2f} panel {cr(v,'#2a3a4c'):.2f}")
