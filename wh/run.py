from faster_whisper import WhisperModel
import glob
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in sorted(glob.glob('t/tb_*.mp3')+glob.glob('t/v5_mushaf_*.mp3')):
    s,info=m.transcribe(f,language='ar',beam_size=5)
    o.write(f+' | '+' '.join(x.text for x in s)+'\n');o.flush()
