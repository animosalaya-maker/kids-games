import torchaudio as ta,os,json,sys,torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
J=json.load(open('ct/batch.json'));R=json.load(open('ct/redo.json'));os.makedirs('co3',exist_ok=True)
part=int(sys.argv[1]);n=int(sys.argv[2])
for i,k in enumerate(R):
    if i%n!=part:continue
    for s in range(5):
        torch.manual_seed(100+s);w=m.generate(J[k],language_id="ar",audio_prompt_path='ct/ref_mahmoud.wav',exaggeration=0.35,cfg_weight=0.5);ta.save(f'co3/{k}_{s}.wav',w,m.sr);print('done',k,s,flush=True)
