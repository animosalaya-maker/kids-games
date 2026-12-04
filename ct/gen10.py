import torchaudio as ta,os,sys,torch
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu");os.makedirs('co10',exist_ok=True)
L=["فكرةُ الخندق، الجزءُ الثاني.", "قال سلمان: في بلادِنا، إذا جاء العدوّ حفرنا خندقًا!", "فأعجبت الفكرةُ الجميع، وبدأوا الحفرَ فورًا.", "في البردِ والجوع، يحفرون ليلًا ونهارًا.", "حتى صارَ الخندقُ طويلًا وعميقًا حولَ المدينة.", "وجاء الأحزابُ، فوقفوا متعجّبين! لم يروا شيئًا كهذا من قبل.", "وأرسلَ اللهُ ريحًا شديدة، ففرّقت جموعَهم.", "الشورى والتفكيرُ الذكيّ، يحميانِ الجميع.", "إذا عجبتك القصة، شاركها، وتابعنا للقصةِ الجاية."]
J=[(i,s) for i in range(len(L)) for s in (300,301)]
part=int(sys.argv[1]);n=int(sys.argv[2])
for k,(i,s) in enumerate(J):
    if k%n!=part:continue
    torch.manual_seed(s);w=m.generate(L[i],language_id='ar',audio_prompt_path='ct/ref_mahmoud_ar_fusha.wav',exaggeration=0.2,cfg_weight=0.25,temperature=0.7);ta.save(f'co10/l{i}_{s}.wav',w,m.sr);print('done',i,s,flush=True)
