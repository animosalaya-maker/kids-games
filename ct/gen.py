import torchaudio as ta,torch,os,sys
from chatterbox.mtl_tts import ChatterboxMultilingualTTS
m=ChatterboxMultilingualTTS.from_pretrained(device="cpu")
txt="في ظلماتٍ ثلاث… ظلمةِ الليل، وظلمةِ البحر، وظلمةِ بطنِ الحوت… نادى يونسُ عليه السلام ربَّه: لا إلهَ إلا أنتَ سبحانكَ إني كنتُ من الظالمين."
os.makedirs('co',exist_ok=True)
for name,ref,ex,cfg in [('default',None,0.5,0.5),('hamdan_clone','ct/ref_hamdan.wav',0.4,0.4)]:
    kw=dict(language_id="ar",exaggeration=ex,cfg_weight=cfg)
    if ref: kw['audio_prompt_path']=ref
    w=m.generate(txt,**kw);ta.save(f'co/{name}.wav',w,m.sr);print('done',name,flush=True)
