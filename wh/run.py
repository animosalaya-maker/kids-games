from faster_whisper import WhisperModel
import glob
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in sorted(glob.glob('co10/l*_31*.wav')):
    s,info=m.transcribe(f,language=('tr' if 'tr_' in f else 'ar'),beam_size=5)
    o.write(f+' | '+' '.join(x.text for x in s)+'\n');o.flush()
