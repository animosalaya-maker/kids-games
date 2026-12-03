import glob
from resemblyzer import VoiceEncoder, preprocess_wav
import numpy as np
enc=VoiceEncoder()
R={k:enc.embed_utterance(preprocess_wav(f)) for k,f in [('ar','vref/ar_new.wav'),('tr','ct/ref_mahmoud_tr.wav'),('old','ct/ref_mahmoud.wav')]}
o=open('wh/out.txt','a')
for f in sorted(glob.glob('co8/*.wav'))+['co7/r1_2.wav']:
    e=enc.embed_utterance(preprocess_wav(f));o.write(f+' sim '+' '.join(f'{k}={float(np.dot(e,v)):.3f}' for k,v in R.items())+'\n')
