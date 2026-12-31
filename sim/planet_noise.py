import numpy as np
from numba import njit,prange
r=np.random.default_rng(99);perm=np.concatenate([r.permutation(256)]*3).astype(np.int64);G=r.normal(size=(256,3));G/=np.linalg.norm(G,axis=1)[:,None]
@njit(parallel=True,fastmath=True)
def _f(P,f0,O,ox,perm,G):
    out=np.zeros(len(P),np.float32)
    for q in prange(len(P)):
        s=0.;a=1.;f=f0
        for o in range(O):
            x=P[q,0]*f+ox+100+o*9;y=P[q,1]*f+ox*.7+100+o*5;z=P[q,2]*f+ox*1.3+100+o*3
            xi=int(np.floor(x));yi=int(np.floor(y));zi=int(np.floor(z));fx=x-xi;fy=y-yi;fz=z-zi
            u=fx*fx*(3-2*fx);v=fy*fy*(3-2*fy);w=fz*fz*(3-2*fz);r=0.
            for i in range(2):
                for j in range(2):
                    for k in range(2):
                        g=G[perm[perm[perm[(xi&255)+i]+(yi&255)+j]+(zi&255)+k]]
                        r+=(g[0]*(fx-i)+g[1]*(fy-j)+g[2]*(fz-k))*(u if i else 1-u)*(v if j else 1-v)*(w if k else 1-w)
            s+=a*r;a*=.5;f*=2.03
        out[q]=s
    return out
def N3(P,f,O,ox): return _f(P.reshape(-1,3).astype(np.float64),f,O,ox,perm,G).reshape(P.shape[:-1])
