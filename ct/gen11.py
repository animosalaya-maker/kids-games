import torchaudio as ta,os,sys,torch
from chatterbox.vc import ChatterboxVC
m=ChatterboxVC.from_pretrained(device="cpu");os.makedirs('co11',exist_ok=True)
J=[(s,r) for s in ['khandaq2','bilal1'] for r in ['fusha','sham','full']]
part=int(sys.argv[1]);n=int(sys.argv[2])
for k,(s,r) in enumerate(J):
    if k%n!=part:continue
    w=m.generate(f'vc/src_{s}.mp3',target_voice_path=f'ct/ref_mahmoud_ar_{r}.wav');ta.save(f'co11/{s}_{r}.wav',w,m.sr);print('done',s,r,flush=True)
