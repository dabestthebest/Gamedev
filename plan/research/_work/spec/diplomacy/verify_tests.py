import math
def ws(pa,pb,era):
    num=100*(pa-pb); den=max(pa+pb,20*(era+1))
    s=1 if num>0 else -1 if num<0 else 0
    return s*((2*abs(num)+den)//(2*den))
# test 1 (tenths)
peace=(47-10)//5; settled=-30+7*1
print("T1", peace, settled, peace+6+2+3-6+int(settled/10))
# test 10/11
print("T10 WS(H)", ws(26+22,14,2))
I=30; print("T11 cap",15*I,"lump",400*50//100,"gpt",30*25//100,"total",200+7*20+30)
# test 12
feas=100*50//100+(20*25//100)*20; print("T12",min(15*20,feas),min(5*20,feas))
# test 13
pts=lambda n: n*1.5; print("T13",pts(114-100),pts(134-100))
# test 17 tenths
print("T17",(-30+12)-30,int(((-30+12)-30)/10))
# test 20
g_cap=10+round(40*6/16); G=80+g_cap; share=lambda x: x*50//100
print("T20",g_cap,G,G+2*g_cap,share(80),share(80)+share(g_cap),share(80)+share(g_cap)+share(2*g_cap))
# test 21
print("T21",G-g_cap,10+2*(6*75//100))
# test 23/24/25
print("T23",4+3,12*50//100,"T24",200*25//100,260>=250,220>=200,220<250,"T25",max(95,95),max(95,60+20,75+20))
# test 27
print("T27",math.ceil(40*70/100),math.ceil(20*70/100),-5*200//100,-10*200//100)
