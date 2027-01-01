import json,subprocess,sys
def sec(n,ms,pos,neg=[]):return dict(section_name=n,duration_ms=ms,positive_local_styles=pos,negative_local_styles=neg,lines=[])
T={'disco':["nu-disco french house","120 BPM","funky slap bassline","chopped disco guitar","handclaps","warm filtered chords","playful","feel-good","polished modern mix"],
'bounce':["bouncy feel-good house","120 BPM","plucky synth hook","round bouncy bass","crisp claps and shakers","bright piano stabs","playful","summery","polished modern mix"]}
n=sys.argv[1]
p=dict(positive_global_styles=T[n],negative_global_styles=["vocals","dark","aggressive","distorted","ominous","ukulele","whistling","corporate","cheesy"],sections=[
 sec("Opening",8000,["starts on beat one","light groove","filtered chords","curious and playful"],["fade in","full drums"]),
 sec("Errands",6000,["bass and claps join","cheeky groove","building"]),
 sec("Pause",4000,["drums and bass stop","one soft held chord","light ticking"],["drums","bass"]),
 sec("Drop",17000,["joyful drop on beat one","full groove","catchy hook"],["quiet"]),
 sec("Lift",15000,["bigger hook returns on beat one","extra percussion","euphoric and fun"],["quiet"]),
 sec("Arrival",6000,["peak of the song","wide happy chords","full groove"]),
 sec("Ending",4000,["final happy chord on beat one","ring out"],["new melody"])])
r=subprocess.run(['curl','-sS','-m','110','-w','%{http_code}','-H','Content-Type: application/json','-d',json.dumps(dict(composition_plan=p,respect_sections_durations=True)),'https://api.elevenlabs.io/v1/music?output_format=mp3_44100_192','-o',f'music/{n}.mp3'],capture_output=True,text=True);print(n,r.stdout,r.stderr)
