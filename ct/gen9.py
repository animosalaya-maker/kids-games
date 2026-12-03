import torchaudio as ta,os,sys,torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu");os.makedirs('co9',exist_ok=True)
TX={'ar':'سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيم. من قالها مئة مرة، حُطَّت خطاياه وإن كانت مثل زبد البحر.','sh':'يا جماعة، شو رأيكن نقول سبحان الله هلّق؟ شغلة بسيطة، ما بتاخد منك ولا دقيقة.','tr':'Merhaba arkadaşlar. Bu gece size çok ilginç bir hikâye anlatacağım, sonuna kadar izleyin.'}
REF={'ar':'ct/ref_mahmoud_ar_fusha.wav','sh':'ct/ref_mahmoud_ar_sham.wav','tr':'ct/ref_mahmoud_tr.wav'}
P=[('a',0.25,0.3),('b',0.3,0.4),('c',0.2,0.25)]
J=[(k,p) for k in TX for p in P]
part=int(sys.argv[1]);n=int(sys.argv[2])
for i,(k,(tag,ex,cf)) in enumerate(J):
    if i%n!=part:continue
    torch.manual_seed(300);w=m.generate(TX[k],language_id=('tr' if k=='tr' else 'ar'),audio_prompt_path=REF[k],exaggeration=ex,cfg_weight=cf,temperature=0.7);ta.save(f'co9/{k}_{tag}.wav',w,m.sr);print('done',k,tag,flush=True)
