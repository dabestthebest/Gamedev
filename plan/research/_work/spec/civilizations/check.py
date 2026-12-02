import math
def lum(h):
    h=h.lstrip('#'); r,g,b=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    f=lambda c: c/12.92 if c<=0.03928 else ((c+0.055)/1.055)**2.4
    return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b)
def cr(a,b):
    la,lb=lum(a),lum(b); hi,lo=max(la,lb),min(la,lb); return (hi+0.05)/(lo+0.05)
pal={
 'aztec':('#E69F00','#2B1700'),
 'korea':('#56B4E9','#0B2545'),
 'greece':('#0072B2','#FFFFFF'),
 'england':('#D55E00','#FFFFFF'),
 'arabia':('#009E73','#F7F3E3'),
 'rome':('#7B3294','#F0E442'),
 'barbarian':('#1B1B1B','#E03C31'),
 'freecity':('#8A8F98','#111111'),
}
grass='#35dda4'
for k,(p,s) in pal.items():
    print(f"{k:10s} glyph {cr(p,s):5.2f}  vs grass {cr(p,grass):5.2f}  vs dark slate {cr(p,'#1b2633'):5.2f}")
# unique district costs, tenths, round5T10 = nearest 50 tenths half up
def round5T10(x): return ((x+25)//50)*50
for e in range(6):
    c1=round5T10(600*(100+60*e)//100)
    c2d=round5T10(c1*60//100)
    print(e, c1/10, round5T10(c1*50//100)/10, c2d/10, round5T10(c2d*50//100)/10)
# damage check
for d in (18,15,19):
    print(d, 30*math.exp(d/25))
