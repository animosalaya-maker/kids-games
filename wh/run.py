from faster_whisper import WhisperModel
import json
m=WhisperModel('medium',device='cpu',compute_type='int8')
s,info=m.transcribe('wh/a8.m4a',language='ar',beam_size=5,word_timestamps=True)
out=[]
o=open('wh/out.txt','w')
for x in s:
    o.write(f"{x.start:.2f}-{x.end:.2f} | {x.text}\n");out.append({'s':x.start,'e':x.end,'t':x.text,'w':[[w.word,w.start,w.end] for w in x.words]})
json.dump(out,open('wh/a8.json','w'),ensure_ascii=False)
