import sys,numpy as np;from PIL import Image
z=np.load(sys.argv[1]);E=z['E'][::2,::2];T=z['T'][::2,::2];P=z['PR'][::2,::2]
c=np.zeros(E.shape+(3,));L=E>0
c[~L]=np.stack([20+0*E,60+0*E,110+0*E],-1)[~L]+np.clip(E[~L][:,None]*12,-60,0)
dry=np.clip(P/(200+25*np.clip(T,0,30)),0,2)[...,None]/2
col=np.array([215,185,130])*(1-dry)+np.array([40,95,40])*dry
col=np.where((T<-6)[...,None],np.array([240,240,245]),col)
gy,gx=np.gradient(E);sh=np.clip(1+(-gx+-gy)*1.2,.4,1.5)[...,None]
c[L]=(col*sh)[L];A=z['A'].reshape(E.shape[0]*2,-1);A=np.maximum.reduce([A[::2,::2],A[1::2,::2],A[::2,1::2],A[1::2,1::2]])
c[L&(A>1e5)]=[60,120,220]
Image.fromarray(np.clip(c,0,255).astype('uint8')).save(sys.argv[2])
