import torchaudio as ta,os,json,sys
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
J=json.load(open('ct/batch.json'));os.makedirs('co2',exist_ok=True)
part=int(sys.argv[1]);n=int(sys.argv[2])
for i,(k,t) in enumerate(sorted(J.items())):
    if i%n!=part or os.path.exists(f'co2/{k}.wav'):continue
    w=m.generate(t,language_id="ar",audio_prompt_path='ct/ref_mahmoud.wav',exaggeration=0.35,cfg_weight=0.35);ta.save(f'co2/{k}.wav',w,m.sr);print('done',k,flush=True)
