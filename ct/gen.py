import torchaudio as ta,os
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
T={'yunus':"في ظلماتٍ ثلاث… ظلمةِ الليل، وظلمةِ البحر، وظلمةِ بطنِ الحوت… نادى يونسُ عليه السلام ربَّه: لا إلهَ إلا أنتَ سبحانكَ إني كنتُ من الظالمين.",
   'istighfar':"كم مرّةً أخطأت؟ قطرةٌ في كأس؟ ملءُ بحيرة؟ ملءُ محيط؟ ثُمّ… تريدُ أن تعود؟ استغفِر."}
os.makedirs('co',exist_ok=True)
for k,t in T.items():
    for tag,ex,cfg in [('calm',0.35,0.35),('warm',0.55,0.45)]:
        w=m.generate(t,language_id="ar",audio_prompt_path='ct/ref_mahmoud.wav',exaggeration=ex,cfg_weight=cfg);ta.save(f'co/mahmoud_{k}_{tag}.wav',w,m.sr);print('done',k,tag,flush=True)
