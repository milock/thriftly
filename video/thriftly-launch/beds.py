import subprocess,numpy as np
R=48000
def load(n):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'music/{n}.mp3','-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True).stdout,'f4').reshape(-1,2).astype(float)
def join(x,parts):
    k=int(.012*R);out=None
    for a,b in parts:
        i=int(a*R)
        if out is None:out=x[i:int(b*R)].copy();continue
        s=x[i-k:int(b*R)].copy();r=np.linspace(0,1,k)[:,None];out[-k:]=out[-k:]*np.sqrt(1-r)+s[:k]*np.sqrt(r);out=np.vstack([out,s[k:]])
    return out
def low(x,f):
    X=np.fft.rfft(x,axis=0);q=np.fft.rfftfreq(len(x),1/R)[:,None];return np.fft.irfft(X/(1+(q/f)**4),len(x),axis=0)
def save(n,y):
    y=y[:60*R];subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-',f'music/{n}-33.wav'],input=y.astype('f4').tobytes());print(n,len(y)/R,' '.join(f'{20*np.log10(np.sqrt((y[i:i+R//2]**2).mean())+1e-6):.0f}' for i in range(0,len(y)-R//2,R//2)))
def up(x,a,b,db):x[int(a*R):int(b*R)]*=10**(db/20)
def soft(y,a,b,f,g0,g1):
    # the groove keeps going, heard through a wall, so the pause stays light and never ominous
    a,b=int(a*R),int(b*R);p=R//2;m=low(y[a-p:b+p],f)[p:-p]*np.linspace(g0,g1,b-a)[:,None];k=int(.03*R);w=np.ones((b-a,1));w[:k]=np.linspace(0,1,k)[:,None];w[-k:]=np.linspace(1,0,k)[:,None];y[a:b]=y[a:b]*(1-w)+m*w
def bed(src,out,parts,o,lift):
    # o = where that track's own drop sits. It lands on 22s, when the map lights up.
    x=load(src)[int(.045*R):];x=np.vstack([x,np.zeros((8*R,2))]);up(x,0,14,lift)
    a=join(x,[(0,8),(4,14)]);d=x[int(o*R):int((o+4)*R)].copy()   # 18-22 borrows the drop's groove, muffled
    y=np.vstack([a,d]);z=join(x,parts);k=int(.005*R);z[:k]*=np.linspace(0,1,k)[:,None];y=np.vstack([y,z])
    y=np.vstack([y,np.zeros((60*R,2))])[:60*R]
    soft(y,18,22,420,.4,.55);soft(y,37,38,500,.5,.6)
    # let the last chord ring out to the final frame
    g=np.random.default_rng(3);n=int(3*R);ir=g.standard_normal((n,2))*np.exp(-np.arange(n)/R/.75)[:,None]
    s=low(y[int(57*R):int(58.1*R)],3500);L=len(s)+n;w=np.fft.irfft(np.fft.rfft(s,L,axis=0)*np.fft.rfft(ir,L,axis=0),L,axis=0)
    w*=.16*np.sqrt((s**2).mean())/np.sqrt((w[:R]**2).mean())*2.2;a=int(57*R);b=min(len(w),60*R-a);r=np.clip((np.arange(b)/R-.3)/.7,0,1)[:,None];y[a:a+b]+=w[:b]*r
    save(out,y)
import sys
if 'bounce' not in sys.argv:bed('disco','disco',[(16,32),(36,62)],16,6)
if 'bounce' in sys.argv:bed('bounce','bounce',[(21,65)],21,8)
