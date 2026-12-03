import torchaudio as ta,os,sys,torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu");os.makedirs('co8',exist_ok=True)
jobs=[('ar_f','ar','ct/ref_mahmoud_ar_fusha.wav','سُبْحَانَ اللهِ وَبِحَمْدِهِ، سُبْحَانَ اللهِ الْعَظِيم. من قالها مئة مرة، حُطَّت خطاياه وإن كانت مثل زبد البحر.'),
('ar_s','ar','ct/ref_mahmoud_ar_sham.wav','يا جماعة، شو رأيكن نقول سبحان الله هلّق؟ شغلة بسيطة، ما بتاخد منك ولا دقيقة.'),
('tr','tr','ct/ref_mahmoud_tr.wav','Merhaba arkadaşlar. Bu gece size çok ilginç bir hikâye anlatacağım, sonuna kadar izleyin.')]
part=int(sys.argv[1]);n=int(sys.argv[2])
J=[(a,b,c,d,s) for a,b,c,d in jobs for s in range(2)]
for i,(k,l,ref,txt,s) in enumerate(J):
    if i%n!=part:continue
    torch.manual_seed(200+s);w=m.generate(txt,language_id=l,audio_prompt_path=ref,exaggeration=0.4,cfg_weight=0.5);ta.save(f'co8/{k}_{s}.wav',w,m.sr);print('done',k,s,flush=True)
