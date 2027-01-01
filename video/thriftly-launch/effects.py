# Four quiet effects, made here from sine waves and noise.
import numpy as np,wave
R=48000;rng=np.random.default_rng(4)
def save(n,x):
    x=x/np.abs(x).max()*.9
    with wave.open(f'assets/{n}.wav','wb') as w:w.setparams((1,2,R,0,'NONE',''));w.writeframes((x*32767).astype('<i2').tobytes())
t=np.arange(int(.05*R))/R;save('key',(rng.normal(size=len(t))*.4+np.sin(2*np.pi*2100*t))*np.exp(-t*160))
t=np.arange(int(.12*R))/R;save('tap',np.sin(2*np.pi*(900*t-1800*t*t))*np.exp(-t*55))
def pop(f0,f1,d):
    t=np.arange(int(d*R))/R;f=f1+(f0-f1)*np.exp(-t/.03);return np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-t/(d/5))*np.minimum(1,t/.002)
save('bonk',pop(420,170,.28))   # a dead end
save('pop',pop(260,620,.16))    # something nice appears
