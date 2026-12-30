import os, json, asyncio, subprocess, wave
from pathlib import Path
from piper_tts import PiperVoice,SynthesisConfig
import numpy as np

ROOT=Path(__file__).resolve().parents[2]
DIR=ROOT/'public/world/voz'; DIR.mkdir(parents=True,exist_ok=True)
SOURCE=ROOT/'public/world'
TMP=ROOT/'tmp/solverin-voice';TMP.mkdir(parents=True,exist_ok=True)
VOICE='Piper es_MX-ald-medium'; RATE='length_scale=1.03'; PITCH='native speaker (no pitch-shift)'
voice=PiperVoice.load(Path(os.environ['SOLVERIN_PIPER_MODEL']))
CONFIG=SynthesisConfig(length_scale=1.03,noise_scale=.5,noise_w_scale=.4,sentence_silence=.18)
SCRIPT={
'web':[
'¿Tu tienda cierra cuando tú duermes?',
'Con Solvera, tus clientes exploran productos y compran desde cualquier pantalla.',
'Abre tu negocio en internet. Prueba la demo.'],
'asistente':[
'Son casi las doce. ¿Quién responde?',
'Tu asistente usa los datos de tu negocio para contestar y canalizar mensajes.',
'Atiende sin perder el toque humano. Pruébalo tú mismo.'],
'agenda':[
'¿Dos clientes reservaron a la misma hora?',
'Eligen el servicio y el horario disponible, sin que se crucen las citas.',
'Confirma y envía recordatorios. Prueba una cita.'],
'tablero':[
'¿Quién tenía que hacer ese pendiente?',
'Organiza tareas por responsable y fecha. Cada persona actualiza su avance.',
'Dirección ve todo el progreso. Explora el tablero.'],
'procesos':[
'¿Otra vez capturando la misma factura?',
'Conectamos el correo, tus reglas y sistemas para registrar datos automáticamente.',
'Tu equipo revisa solo excepciones. Ponlo a prueba.'],
'sistema':[
'¿Ventas y almacén no se ponen de acuerdo?',
'Compras, inventario y pedidos se conectan en una sola aplicación.',
'Cada área trabaja. Dirección ve todo. Explora el sistema.'],
'academia':[
'¿Quién ya pagó su mensualidad?',
'Registra inscripciones, pagos y asistencia en un tablero para tu academia.',
'Consulta el estado de cada grupo. Prueba la demo.']
}
WELCOME='¡Hola! Soy Solverín, tu guía de Solvera Labs. Elige un reto y descubre cómo transformar tu negocio, paso a paso.'
def sh(args):
 subprocess.run(args,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
def ff(*args):sh(['ffmpeg','-hide_banner','-loglevel','error','-y',*map(str,args)])
def secs(file):
 return float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=nw=1:nk=1',str(file)]).decode().strip())
def stamp(s):
 ms=round(s*1000);return f'{ms//3600000:02d}:{(ms//60000)%60:02d}:{(ms//1000)%60:02d}.{ms%1000:03d}'
async def gen(text,path):
 # Synthesis is fully local with the open model.
 with wave.open(str(path),'wb') as f:
  voice.synthesize_wav(text,f,CONFIG)
 await asyncio.sleep(0)
async def welcome():
 raw=TMP/'welcome-raw.wav'
 await gen(WELCOME,raw)
 ff('-i',raw,'-af','highpass=f=75,loudnorm=I=-17:TP=-2:LRA=7','-ar','24000','-ac','1','-b:a','56k',SOURCE/'solverin-welcome.mp3')
 print('welcome done',secs(SOURCE/'solverin-welcome.mp3'),flush=True)

async def service(key):
 text=SCRIPT[key]
 durations=[4.,6.,5.]
 starts=[0.,4.,10.]
 raw=[TMP/f'{key}-{i}-raw.wav' for i in range(3)]
 await asyncio.gather(*(gen(t,p) for t,p in zip(text,raw)))
 # preserve the best natural pacing; fit only if necessary
 spans=[]
 mix=np.zeros(15*24000,dtype=np.int16)
 for i,slot in enumerate(durations):
  trim=TMP/f'{key}-{i}-trim.wav'
  ff('-i',raw[i],'-af','silenceremove=start_periods=1:start_duration=0.05:start_threshold=-48dB,areverse,silenceremove=start_periods=1:start_duration=0.05:start_threshold=-48dB,areverse','-ar','24000','-ac','1','-c:a','pcm_s16le',trim)
  dur=secs(trim);limit=slot-.36
  atempo=max(1.,dur/limit)
  if atempo>1.22: print('WARN: segment >1.22',key,i,round(atempo,3),flush=True)
  fitted=TMP/f'{key}-{i}.wav'
  ff('-i',trim,'-af',f'atempo={atempo:.6f},afade=t=in:st=0:d=0.025,afade=t=out:st={max(0,min(dur/atempo,limit)-.035):.4f}:d=0.035','-ar','24000','-ac','1','-c:a','pcm_s16le',fitted)
  with wave.open(str(fitted),'rb') as w: arr=np.frombuffer(w.readframes(w.getnframes()),dtype=np.int16)
  beg=round((starts[i]+.12)*24000);end=min(beg+len(arr),int((starts[i]+slot-.06)*24000));mix[beg:end]=arr[:end-beg]
  spans.append({'start':beg/24000,'end':end/24000,'text':text[i],'tempo':round(atempo,3)})
 wav=TMP/f'{key}-combined.wav'
 with wave.open(str(wav),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(24000);w.writeframes(mix.tobytes())
 # Copy intact video elementary stream; normalized mono voice with no music.
 filt='highpass=f=75,loudnorm=I=-17:TP=-2:LRA=7'
 audio=TMP/f'{key}.mp3'
 ff('-i',wav,'-af',filt,'-ac','1','-ar','24000','-b:a','56k',audio)
 mp4=DIR/f'{key}.mp4'
 ff('-i',SOURCE/f'{key}.mp4','-i',wav,'-map','0:v:0','-map','1:a:0','-c:v','copy','-af',filt,'-c:a','aac','-ac','1','-ar','24000','-b:a','56k','-t','15','-movflags','+faststart',mp4)
 (DIR/f'{key}.vtt').write_text('WEBVTT\n\n'+'\n\n'.join(f'{stamp(s["start"])} --> {stamp(s["end"])}\n{s["text"]}' for s in spans)+'\n',encoding='utf-8')
 (TMP/f'{key}.json').write_text(json.dumps(spans,ensure_ascii=False,indent=2),encoding='utf-8')
 print('done',key,mp4.stat().st_size,[(round(s['start'],2),round(s['end'],2),s['tempo']) for s in spans],flush=True)

async def main():
 await welcome()
 for k in SCRIPT: await service(k)
 (ROOT/'docs/solverin-narration-scripts.json').write_text(json.dumps({'voice':VOICE,'rate':RATE,'pitch':PITCH,'welcome':WELCOME,'services':{k:json.loads((DIR/f'{k}.json').read_text()) for k in SCRIPT}},ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__':asyncio.run(main())
