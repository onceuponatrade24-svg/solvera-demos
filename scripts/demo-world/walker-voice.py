"""Render the optional walking-tour voice from our licensed local Piper model."""
import os,json,subprocess,wave,tempfile
from pathlib import Path
from piper_tts import PiperVoice,SynthesisConfig
ROOT=Path(__file__).resolve().parents[2]
OUT=ROOT/'public/world/paseo';OUT.mkdir(parents=True,exist_ok=True)
voice=PiperVoice.load(Path(os.environ['SOLVERIN_PIPER_MODEL']))
config=SynthesisConfig(length_scale=1.03,noise_scale=.5,noise_w_scale=.4,sentence_silence=.20)
steps=json.loads((ROOT/'src/data/solverin-live.json').read_text())
manifest={}
with tempfile.TemporaryDirectory() as tmp:
 for route,items in steps.items():
  for index,item in enumerate(items,1):
   text=item['title'].rstrip('¡!¿?.')+'. '+item['tip']+' Dato curioso: '+item['fact']
   wav=Path(tmp)/'speech.wav'
   with wave.open(str(wav),'wb') as f: voice.synthesize_wav(text,f,config)
   dest=OUT/f'{route}-{index}.mp3'
   subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),'-af','highpass=f=75,loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','48k',str(dest)],check=True)
   duration=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(dest)]).decode().strip())
   manifest[dest.name]={'text':text,'seconds':round(duration,2)}
   print(dest.name,round(duration,2),dest.stat().st_size,flush=True)
(ROOT/'docs/solverin-tour-voice.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
