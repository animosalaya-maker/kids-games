from faster_whisper import WhisperModel
import glob
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in ['t/tb_intro.mp3','t/tb_go.mp3','t/tb_out.mp3','t/v5_mushaf_4.mp3','t/v5_mushaf_8.mp3']:
    s,info=m.transcribe(f,language='ar',beam_size=5)
    o.write(f+' | '+' '.join(x.text for x in s)+'\n');o.flush()
# r2
# r3
# r4
