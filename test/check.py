import json,math,itertools,collections
from math import isqrt,gcd
from sympy import jacobi_symbol
d=json.load(open('/tmp/dump.json'))
def reduced(D):
    s=math.sqrt(D);o=[]
    for b in range(1,isqrt(D)+1):
        if (b-D)%2: continue
        m=(D-b*b)//4
        for a in range(1,m+1):
            if m%a: continue
            if s-b<2*a<s+b:
                for A in(a,-a):
                    c=-m//A if A>0 else m//(-A)
                    assert b*b-4*A*c==D
                    if gcd(gcd(A,b),c)==1:o.append((A,b,c))
    return o
def rho(f,D):
    a,b,c=f; s=isqrt(D)
    # b' = -b mod 2c, in the window (s-2|c|, s]
    m=2*abs(c); r=s-((s+b)%m); return (c,r,(r*r-D)//(4*c))
def cycles(D):
    S=set(reduced(D));k=0
    while S:
        f=next(iter(S));k+=1
        while f in S: S.remove(f);f=rho(f,D)
    return k
def kron(D,n):
    r=1
    while n%2==0:
        n//=2
        if D%2==0:return 0
        r*=1 if D%8 in(1,7) else -1
    return r*(jacobi_symbol(D%n,n) if n>1 else 1)
bad=0;maxerr=0;tot=0
for D,cs in d['classes'].items():
    D=int(D);h=len(cs);tot+=h
    if cycles(D)!=h: bad+=1;print('cycles',D,h,cycles(D))
    trs={c['tr'] for c in cs}
    if len(trs)!=1: bad+=1;print('trace',D,trs)
    t=int(trs.pop())
    # least t with t^2-D u^2=4 by brute force when small
    if t<20000:
        t0=next(t1 for t1 in range(3,20001) if (t1*t1-4)%D==0 and isqrt((t1*t1-4)//D)**2==(t1*t1-4)//D)
        if t0!=t: bad+=1;print('pell',D,t,t0)
    else: assert (t*t-4)%D==0 and isqrt((t*t-4)//D)**2==(t*t-4)//D
print('class counts, traces checked',tot,'classes; bad',bad)
# analytic class number formula, exact finite form for even primitive characters is for fundamental D; do direct sums
import numpy as np
def fund(D):
    def sf(n):
        return all(n%(p*p) for p in range(2,isqrt(n)+1))
    return (D%4==1 and sf(D)) or (D%4==0 and (D//4)%4 in(2,3) and sf(D//4))
worst=0;cnt=0
for D,cs in d['classes'].items():
    D=int(D)
    if D>1200 or not fund(D):continue
    # h+ log eps+ = sqrt(D) L(1,chi) = - sum_{0<r<D} chi(r) log sin(pi r/D)   (eps+ = (t+u√D)/2, norm +1)
    S=-sum(kron(D,r)*math.log(math.sin(math.pi*r/D)) for r in range(1,D) if gcd(r,D)==1)
    t=int(cs[0]['tr']);eps=math.log((t+math.sqrt(t*t-4))/2) if t<1e15 else math.log(t)
    worst=max(worst,abs(S/eps-len(cs)));cnt+=1
print('analytic formula on',cnt,'fundamental D, worst |h_formula-h|',worst)
bad=0;n0=0
for a,h,b,n,k,st in d['rep']:
    D=h*h-4*a*b
    # brute force over a box big enough for a fundamental domain when D>0: use eps bound
    if D<0: X=int(math.sqrt(4*abs(n)*max(a,b)/-D))+2
    else:
        t=next((t1 for t1 in range(3,200000) if (t1*t1-4)%D==0 and isqrt((t1*t1-4)//D)**2==(t1*t1-4)//D),None)
        if t is None or t>300: continue
        X=int(math.sqrt(4*abs(n)*max(abs(a),abs(b),1)*t*4/ D*4))+5
        if X>1500: continue
    x=np.arange(-X,X+1);G=a*x[:,None]**2+h*x[:,None]*x[None,:]+b*x[None,:]**2
    I,Jj=np.where(G==n);ok=any(gcd(int(x[i]),int(x[j]))==1 for i,j in zip(I,Jj));n0+=1
    if ok!=(k>0) or ok!=(st>=0): bad+=1;print('rep',a,h,b,n,k,st,ok,X)
print('representations',n0,'bad',bad)
bad=0
for a,h,b,m in d['well']:
    a,h,b,m=map(int,(a,h,b,m));A,H,Bb=a,h,b
    while True:
        k=round(-H/(2*A)) if abs(H)<2**50 else -H//(2*A)
        H,Bb=H+2*A*k,A*k*k+H*k+Bb
        if A<=Bb:break
        A,H,Bb=Bb,-H,A
    if A!=m:bad+=1
print('wells',len(d['well']),'bad',bad)
