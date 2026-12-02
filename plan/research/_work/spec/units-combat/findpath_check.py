import heapq, itertools
DIRS=[(1,0),(1,-1),(0,-1),(-1,0),(-1,1),(0,1)]
def dist(a,b):
    dq=a[0]-b[0]; dr=a[1]-b[1]
    return (abs(dq)+abs(dq+dr)+abs(dr))//2
def tidx(t):
    q,r=t; row=r+10; col=q+(r-(r&1))//2+10
    return row*100+col
def inb(t): return -6<=t[0]<=12 and -6<=t[1]<=6
enemy=(3,0)
covered={(enemy[0]+d[0],enemy[1]+d[1]) for d in DIRS}
def findpath(start,target,maxm,ignore_zoc):
    # state: tile; g=(turns*1000+used); store remaining
    g0=0
    best={start:(0,0,maxm)}  # g, turns, remaining
    parent={start:None}
    h=lambda t: dist(t,target)*4
    openq=[(g0+h(start),h(start),tidx(start),start)]
    closed=set()
    while openq:
        f,hh,ti,t=heapq.heappop(openq)
        if t in closed: continue
        closed.add(t)
        if t==target: break
        g,turns,rem=best[t]
        for d in DIRS:
            n=(t[0]+d[0],t[1]+d[1])
            if not inb(n) or n==enemy: continue
            cost=4
            nturns,nrem,used=turns,rem,g-turns*1000
            if cost<=nrem or (nrem==maxm and nrem>0):
                nrem = nrem-cost if cost<=nrem else 0
            else:
                nturns+=1; nrem=maxm
                nrem-=cost
            if n in covered and not ignore_zoc and n!=target:
                nrem=0
            ng=nturns*1000+(maxm-nrem)
            if n in covered and not ignore_zoc: ng=nturns*1000+maxm
            if n not in best or ng<best[n][0]:
                best[n]=(ng,nturns,nrem); parent[n]=t
                heapq.heappush(openq,(ng+h(n),h(n),tidx(n),n))
    # reconstruct
    path=[]; t=target
    while t!=start: path.append(t); t=parent[t]
    path.reverse()
    turns=[best[p][1]+1 for p in path]
    return path,turns
print(findpath((0,0),(5,-1),12,False))
print(findpath((0,0),(5,-1),16,True))
# brute force all 5-step geodesics turn counts with zoc for scout
def simulate(path,maxm):
    turn=1; rem=maxm
    for n in path:
        if n==enemy: return None
        if 4>rem and not rem==maxm:
            turn+=1; rem=maxm
        rem-=4
        if n in covered: rem=0
    return turn
import itertools
res=[]
for k in range(5):
    seq=[(1,0)]*5; seq[k]=(1,-1)
    t=(0,0); p=[]
    for d in seq:
        t=(t[0]+d[0],t[1]+d[1]); p.append(t)
    res.append((p,simulate(p,12), any(x in covered for x in p[:-1])))
for r in res: print(r)
