# mix.py NAME : the music bed plus the cues in piece.json, at -14 LUFS with a true peak under -1 dBTP -> build/bed-NAME.wav
import json,re,subprocess,sys,numpy as np
R=48000;p=json.load(open('piece.json'));n=sys.argv[1];L=p['duration']*R
def load(f):return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','2','-ar',str(R),'-f','f32le','-'],capture_output=True,check=True).stdout,'f4').reshape(-1,2)
x=np.zeros((L,2));m=load(f'music/{n}-33.wav')[:L];x[:len(m)]+=m
ref=-14
def ff(a,y):return subprocess.run(['ffmpeg','-hide_banner','-y','-f','f32le','-ar',str(R),'-ac','2','-i','-',*a],input=y.astype('f4').tobytes(),capture_output=True)
lufs=lambda y:float(re.findall(r'I:\s+(-?[\d.]+) LUFS',ff(['-af','ebur128=framelog=quiet','-f','null','-'],y).stderr.decode())[-1])
x*=10**((ref-lufs(x))/20)
for c in p['sound']['cues']:
    y=load(c['file'])*10**(c['gain']/20);a=int(c['at']*R);y=y[:L-a];x[a:a+len(y)]+=y
k=int(.6*R);x[-k:]*=np.linspace(1,0,k)[:,None]
for _ in range(3):
    ff(['-af','aresample=192000,alimiter=limit=0.78:level=false:attack=2:release=60,aresample=48000','-ar',str(R),f'build/bed-{n}.wav'],x);x=x*10**((ref-lufs(load(f'build/bed-{n}.wav')))/20)
print(n,'LUFS',lufs(load(f'build/bed-{n}.wav')))
