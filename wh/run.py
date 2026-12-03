from faster_whisper import WhisperModel
import glob
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in sorted(['co7/r6_x.wav']):
    s,_=m.transcribe(f,language='ar',beam_size=5);o.write(f+' | '+' '.join(x.text for x in s)+'\n');o.flush()
# co5
# co7
