import torchaudio as ta,os,json,sys,torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
J=json.load(open('ct/batch4.json'));os.makedirs('co4',exist_ok=True)
part=int(sys.argv[1]);n=int(sys.argv[2])
jobs=[(k,s) for k in J for s in range(4 if k!='g_a' else 6)]
for i,(k,s) in enumerate(jobs):
    if i%n!=part:continue
    torch.manual_seed(100+s);w=m.generate(J[k],language_id="ar",audio_prompt_path='ct/ref_mahmoud.wav',exaggeration=0.35,cfg_weight=0.5);ta.save(f'co4/{k}_{s}.wav',w,m.sr);print('done',k,s,flush=True)
