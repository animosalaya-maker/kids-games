from faster_whisper import WhisperModel
m=WhisperModel('medium',device='cpu',compute_type='int8')
o=open('wh/out.txt','w')
for f in ['vref/ar_new.wav']:
    s,info=m.transcribe(f,beam_size=5,word_timestamps=False)
    o.write(f+' lang='+info.language+'\n')
    for x in s:o.write(f'{x.start:.2f}-{x.end:.2f} {x.text}\n')
    o.flush()
