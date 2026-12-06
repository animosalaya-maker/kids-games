from faster_whisper import WhisperModel
import glob
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in sorted(x for x in glob.glob('t/v5_*.mp3') if any(k in x for k in ['nuh_2','nuh_3','nuh_4','nuh_5','nuh_6','nakhl_2','istighfar_1','istighfar_5','quran_5'])):
    s,info=m.transcribe(f,language=('tr' if 'tr_' in f else 'ar'),beam_size=5)
    o.write(f+' | '+' '.join(x.text for x in s)+'\n');o.flush()
