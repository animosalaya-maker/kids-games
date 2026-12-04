import torchaudio as ta,os,sys,torch
from chatterbox.vc import ChatterboxVC
m=ChatterboxVC.from_pretrained(device="cpu");os.makedirs('co12',exist_ok=True)
R={'old':'ct/ref_mahmoud.wav','bfull':'ct/ref_bright_full.wav','bfusha':'ct/ref_bright_fusha.wav'}
J=[(s,r) for s in ['bilal1'] for r in R]
part=int(sys.argv[1]);n=int(sys.argv[2])
for k,(s,r) in enumerate(J):
    if k%n!=part:continue
    w=m.generate(f'vc/src_{s}.mp3',target_voice_path=R[r]);ta.save(f'co12/{s}_{r}.wav',w,m.sr);print('done',s,r,flush=True)
