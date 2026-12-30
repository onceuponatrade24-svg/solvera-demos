import os, math, sys, random, subprocess, functools
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import numpy as np

W,H=544,680
FPS=20
DURATION=15
ROOT=Path(__file__).resolve().parents[2]
DIR=ROOT/"public"/"world"
DIR.mkdir(exist_ok=True, parents=True)
FONT=os.environ.get("SOLVERA_FONT_PATTERN","/usr/share/fonts/truetype/artifacts/inter/Inter_{}{}.ttf")
@functools.lru_cache(None)
def font(size,bold=False):
 try: return ImageFont.truetype(FONT.format("700" if bold else "400","Bold" if bold else "Regular"),size)
 except OSError: return ImageFont.truetype("DejaVuSans-Bold.ttf" if bold else "DejaVuSans.ttf",size)
O=(255,106,0); A=(255,138,0); Y=(255,184,0); K=(14,15,18); WH=(248,245,240); MUT=(173,180,189); GREEN=(77,220,147)
logo=Image.open(ROOT/'public/brand/symbol.png').convert('RGBA');logo.thumbnail((28,28))
DATA={
'web': dict(num='01',name='WEB & E-COMMERCE',hook=('¿Tu tienda cierra','cuando tú duermes?'),middle=('Abre tu escaparate','también en internet.'),end=('Tu tienda,','en cualquier pantalla.'),sub=['Un cliente busca tu negocio desde su celular.','Catálogo, carrito y sitio adaptable.','Explora las páginas web de Solvera.'],panel='TIENDA EN LÍNEA',tags=['SIN TIENDA WEB','CATÁLOGO EN LÍNEA','COMPRA SIMULADA'],color=(223,155,94)),
'asistente':dict(num='02',name='ASISTENTE IA',hook=('Son las 11:47 PM.','¿Quién responde?'),middle=('Conecta tus canales','con tu asistente IA.'),end=('Tu negocio responde.','Tú puedes descansar.'),sub=['Un mensaje llega después de cerrar.','La IA usa los datos de tu negocio.','Prueba cómo responde y deriva a tu equipo.'],panel='BANDEJA INTELIGENTE',tags=['MENSAJE PENDIENTE','RESPUESTA AUTOMÁTICA','ATENCIÓN EN CURSO'],color=(112,167,232)),
'agenda':dict(num='03',name='AGENDA AUTOMÁTICA',hook=('Dos citas.','El mismo horario.'),middle=('Elige servicio,','día y hora libre.'),end=('Citas confirmadas','sin cruzar horarios.'),sub=['La agenda manual se puede volver un caos.','La disponibilidad se actualiza al reservar.','Prueba el flujo de una cita.'],panel='AGENDA DE CITAS',tags=['HORARIO EN CONFLICTO','HORARIO DISPONIBLE','CITA CONFIRMADA'],color=(185,139,237)),
'tablero':dict(num='04',name='ORGANIZADOR DE PROYECTOS',hook=('¿Quién tenía','que hacer eso?'),middle=('Asigna responsables','y fechas de entrega.'),end=('Todo el equipo','ve el avance.'),sub=['Un pendiente perdido entre mensajes.','Cada área tiene su propio tablero.','Mueve tareas en la demo interactiva.'],panel='TABLERO DE EQUIPO',tags=['PENDIENTES SUELTOS','TAREAS ORGANIZADAS','AVANCE VISIBLE'],color=(235,162,86)),
'procesos':dict(num='05',name='AUTOMATIZACIÓN DE PROCESOS',hook=('¿Otra vez copiar','la misma factura?'),middle=('Conecta correo,','reglas y operaciones.'),end=('Tu equipo revisa','solo las excepciones.'),sub=['La captura manual consume tiempo.','La información pasa entre sistemas.','Prueba las reglas de arribos en la demo.'],panel='FLUJO DE ARRIBOS',tags=['CAPTURA MANUAL','FLUJO CONECTADO','EXCEPCIONES VISIBLES'],color=(91,206,198)),
'sistema':dict(num='06',name='SISTEMA OPERATIVO',hook=('Ventas y almacén','no se ponen de acuerdo.'),middle=('Una operación.','Todos conectados.'),end=('Cada área trabaja.','Dirección ve todo.'),sub=['Distintos archivos pueden mostrar datos distintos.','Compras, almacén y ventas se sincronizan.','Cambia de perfil en el sistema demo.'],panel='CENTRO DE OPERACIONES',tags=['DATOS DISPERSOS','MÓDULOS CONECTADOS','VISTA DE DIRECCIÓN'],color=(93,173,219)),
'academia':dict(num='07',name='GESTIÓN DE ACADEMIAS',hook=('¿Quién ya pagó','su mensualidad?'),middle=('Registra alumnos,','pagos y asistencia.'),end=('Control de grupos','en un mismo lugar.'),sub=['El negocio necesita saber quién falta.','Los pagos simulados actualizan el tablero.','Explora academias, idiomas y gimnasios.'],panel='ACADEMIA • CONTROL',tags=['PAGOS POR REVISAR','ALUMNO REGISTRADO','ESTADO ACTUALIZADO'],color=(217,125,161)),
}
def mix(a,b,t):return tuple(int(x+(y-x)*max(0,min(t,1))) for x,y in zip(a,b))
def shade(c,k):return tuple(max(0,min(255,int(i*k))) for i in c)
def ease(t):t=max(0,min(1,t)); return t*t*(3-2*t)
def rr(d,b,r,fill,outline=None,width=1): d.rounded_rectangle(tuple(map(int,b)),r,fill,outline,width)
def txt(d,x,y,text,size=16,color=WH,bold=False,anchor=None): d.text((int(x),int(y)),text,font=font(size,bold),fill=color,anchor=anchor)
def wrap_title(d,line,y,maxwidth=488):
  sz=42
  while d.textlength(line,font=font(sz,True))>maxwidth:sz-=1
  txt(d,28,y,line,sz,WH,True)
def draw_logo(im,d):
  im.paste(logo,(26,23),logo)
  txt(d,63,23,"SOLVERA",15,WH,True)
  txt(d,63,39,"LABS  /  DEMO WORLD",10,MUT,True)

xx,yy=np.meshgrid(np.arange(W),np.arange(H))
glow=np.maximum(0,1-np.sqrt(((xx-360)/460)**2+((yy-355)/460)**2))
bg=np.zeros((H,W,3),dtype=np.uint8)
for idx,(base,k) in enumerate(zip((11,13,17),(28,14,5))):bg[:,:,idx]=(base+glow**3*k).astype('uint8')
BASE=Image.fromarray(bg,'RGB')

class World:
 def __init__(self,d,ox,oy,s):self.d=d; self.ox=ox;self.oy=oy; self.s=s
 def p(self,x,y,z):return (int(self.ox+(x-.50*y)*self.s), int(self.oy+(.28*y+.10*x-z)*self.s))
 def poly(self,ps,fill,outline=None):self.d.polygon([self.p(*p) for p in ps],fill,outline)
 def box(self,x,y,z,w,dep,h,c):
   p=self.p
   # left side shadow, face y+ brightest, top warm
   self.poly([(x,y,z),(x,y+dep,z),(x,y+dep,z+h),(x,y,z+h)],shade(c,.66))
   self.poly([(x,y+dep,z),(x+w,y+dep,z),(x+w,y+dep,z+h),(x,y+dep,z+h)],shade(c,.90))
   self.poly([(x,y,z+h),(x+w,y,z+h),(x+w,y+dep,z+h),(x,y+dep,z+h)],shade(c,1.13))
   # slim ornamental highlights
   self.d.line([p(x,y+dep,z+h),p(x+w,y+dep,z+h)],fill=shade(c,1.20),width=1)
 def face(self,x,y,z,w,h,c):self.poly([(x,y,z),(x+w,y,z),(x+w,y,z+h),(x,y,z+h)],c)
 def shadow(self,x,y,r=1):
   p=self.p(x,y,0);s=self.s
   self.d.ellipse((p[0]-r*s,p[1]-.28*r*s,p[0]+r*s,p[1]+.28*r*s),fill=(18,19,23))

def char(d,ox,oy,scale,t,mode,color,bot=False):
 w=World(d,ox,oy,scale)
 s=scale
 bob=.08*math.sin(t*6.5); walk=math.sin(t*7)
 w.shadow(.47,.2,.88)
 if bot:
    # companion robot with distinctive orange ring and teal face, hover
    z=.25+.11*math.sin(t*5)
    w.box(.02,.00,z,.98,.66,.84,(85,92,102))
    w.box(.04,.01,z+.84,.94,.66,.68,(249,104,18))
    w.face(.17,.68,z+.99,.70,.36,(20,27,37))
    for a in [.27,.60]:
      w.face(a,.685,z+1.13,.12,.14,(105,229,227))
    w.box(.42,.16,z+1.51,.10,.10,.26,(216,222,230))
    w.box(.34,.09,z+1.76,.26,.22,.12,Y)
    for x,zoff in [(-.17,.30),(.98,.35)]:
      w.box(x,.06,z+zoff,.25,.32,.36,(142,151,166))
    for x in [.20,.76]:
      w.box(x,.10,z-.10,.12,.30,.13,(255,184,0))
    return
 # hero proportions, blocky cuboid segments
 skin=(235,177,133)
 # pant legs & sneakers
 for idx,x in enumerate([.07,.54]):
   zoff=(.05+(.07*walk if idx==0 else -.07*walk)) if mode==1 else .03
   w.box(x,.06,zoff,.40,.54,.83,(59,72,92))
   w.box(x-.015,.07,zoff,.44,.68,.20,(235,238,242))
   w.box(x-.015,.07,zoff+.15,.44,.68,.06,(176,181,188))
 # torso & hoodie
 w.box(-.03,-.04,.82+bob,1.0,.64,1.13,color)
 w.face(.14,.603,1.05+bob,.66,.08,shade(color,.62))
 w.face(.41,.605,1.55+bob,.12,.26,(255,205,151))
 # arm movement: left down, right interacts with UI at phase1, cheers at phase2
 left=.08*math.sin(t*5); right=(.28+(.12*math.sin(t*8))) if mode==1 else (.45 if mode==2 else -.10)
 for x,offset,zbase in [(-.37,left,.93),(.96,right,.93)]:
   if mode==2 and x>.5:zbase+=.25
   w.box(x,.00,zbase+offset+bob,.35,.50,.71,shade(color,.92))
   w.box(x,.02,zbase+offset-.12+bob,.35,.49,.25,skin)
 # head
 w.box(.015,-.02,1.96+bob,.90,.69,.84,skin)
 # dark cap/hair, carved eyebrow/eyes
 hair=(50,34,27)
 w.box(-.015,-.045,2.62+bob,.96,.74,.24,hair)
 w.box(.015,-.045,2.42+bob,.19,.74,.24,hair)
 front=.677
 ey=2.36+bob
 blink=(int(t*10)%41==0)
 for x in [.23,.64]:
   w.face(x,front,ey+(0.01 if blink else 0),.095,.045 if blink else .125,(37,28,28))
   w.face(x-.018,front,ey+.15,.14,.045,hair)
 if mode==0:
   w.face(.37,front,2.12+bob,.16,.11,(91,50,38))
 else:
   w.face(.32,front,2.13+bob,.23,.05,(91,50,38))
   w.face(.35,front,2.10+bob,.18,.045,(91,50,38))
 # wrist glow
 if mode==1:
   w.box(.99,.01,1.00+right+bob,.24,.51,.09,Y)

def draw_stage(im,d,t,mode,key):
 # stepped platform polygon, high contrast outlines
 off=0
 p=[(41,508),(354,540),(503,458),(186,427)]
 d.polygon([(a,b+17) for a,b in p],(12,13,16))
 d.polygon([(41,508),(354,540),(354,552),(41,520)],(36,37,43))
 d.polygon([(354,540),(503,458),(503,470),(354,552)],(25,28,31))
 d.polygon(p,(36,39,46))
 d.line([*p,p[0]],fill=(104,84,65),width=2)
 # grid in world stage
 for i in range(1,7):
   f=i/7
   d.line([(41+313*f,508+32*f),(186+317*f,427+31*f)],fill=(52,52,56),width=1)
 for i in range(1,4):
   f=i/4
   d.line([(41+145*f,508-81*f),(354+149*f,540-82*f)],fill=(55,53,55),width=1)
 # animated edge accent
 p0=(41,508);p1=(354,540)
 f=(t*.35)%1;f2=min(1,f+.19)
 d.line([(p0[0]+(p1[0]-p0[0])*f,p0[1]+(p1[1]-p0[1])*f),(p0[0]+(p1[0]-p0[0])*f2,p0[1]+(p1[1]-p0[1])*f2)],fill=O,width=3)
 # tiny standing props to ground world
 w=World(d,452,492,36)
 w.box(0,0,.03,.57,.46,1.06,(57,63,75));w.box(-.10,-.04,1.1,.82,.60,.10,(193,110,39))
 w.box(.03,.02,1.2,.52,.43,.55,(67,120,84))
 # main panel rendered later (floating)
def check(d,x,y,color=GREEN):
 d.ellipse((x-8,y-8,x+8,y+8),fill=shade(color,.35),outline=color,width=1);d.line([(x-4,y),(x-1,y+3),(x+5,y-4)],fill=color,width=2)
def dot(d,x,y,color,r=4):d.ellipse((x-r,y-r,x+r,y+r),fill=color)
def line(d,pts,color=(83,92,107),width=1):d.line(pts,fill=color,width=width)
def ring(d,x,y,r,col):d.ellipse((x-r,y-r,x+r,y+r),outline=col,width=2)

def panel(d,key,t,mode,x,y):
  # Device card in HUD, a single UI per mini-story. Redraw data on same screen.
  data=DATA[key]; b=(x,y,x+305,y+248)
  rr(d,(x+5,y+8,x+310,y+257),19,(14,14,18))
  rr(d,b,18,(24,28,35),(81,77,76),2)
  rr(d,(x+9,y+9,x+296,y+38),9,(43,45,53))
  for i,c in enumerate([(255,105,61),(245,181,69),(76,206,132)]):dot(d,x+20+i*10,y+23,c,3)
  txt(d,x+57,y+17,data['panel'],11,WH,True)
  X=x+15;Y0=y+49
  # mode transitions drive discrete steps & moving data
  if key=='web':
    rr(d,(X,Y0,X+275,Y0+24),6,(43,45,51));txt(d,X+10,Y0+5,"mitienda.mx",12,MUT)
    if mode==0:
      rr(d,(X,Y0+36,X+275,Y0+151),9,(38,34,37));txt(d,X+137,Y0+60,"PÁGINA NO DISPONIBLE",14,(255,130,110),True,anchor="mm")
      ring(d,X+137,Y0+100,15,(255,130,110));line(d,[(X+127,Y0+90),(X+147,Y0+110)],(255,130,110),3)
    else:
      rr(d,(X,Y0+33,X+275,Y0+63),6,O);txt(d,X+10,Y0+38,"MI TIENDA",14,(18,18,20),True);txt(d,X+224,Y0+40,"Carrito",11,(18,18,20),True)
      for i in range(3):
       bx=X+i*93;rr(d,(bx,Y0+71,bx+87,Y0+147),7,(40,45,53))
       w=World(d,bx+32,Y0+107,21);w.box(0,0,0,1.1,.6,.9,[(243,128,64),(100,155,219),(147,202,118)][i]);txt(d,bx+7,Y0+132,["Producto A","Producto B","Producto C"][i],10,MUT)
      if mode==2:check(d,X+262,Y0+86)
  elif key=='asistente':
    rr(d,(X,Y0,X+275,Y0+32),7,(40,45,54));dot(d,X+15,Y0+16, (91,199,147) if mode else (255,126,91));txt(d,X+28,Y0+8,"Cliente  •  11:47 PM",13,WH,True)
    rr(d,(X,Y0+44,X+222,Y0+76),9,(60,65,75));txt(d,X+10,Y0+52,"Hola, ¿cuál es el precio?",13,WH)
    if mode:
      rr(d,(X+40,Y0+89,X+275,Y0+123),9,shade((93,205,154),.30));txt(d,X+52,Y0+97,"¡Hola! Te comparto opciones.",12,WH)
      rr(d,(X+92,Y0+132,X+275,Y0+155),8,shade(O,.30));txt(d,X+103,Y0+137,"Asistente • datos del negocio",10,(255,191,131),True)
    else:
      for i in range(3):dot(d,X+126+i*11,Y0+111,mix(MUT,O,(math.sin(t*6+i)+1)/2),3)
      txt(d,X+138,Y0+130,"Esperando respuesta…",12,MUT,anchor="mm")
  elif key=='agenda':
    txt(d,X+2,Y0+4,"Disponible esta semana",13,WH,True)
    for i,day in enumerate(['L','M','M','J','V','S']):
      bx=X+4+i*45;rr(d,(bx,Y0+32,bx+40,Y0+67),6,(42,47,56));txt(d,bx+20,Y0+50,day,14,MUT,True,anchor="mm")
    for i,hour in enumerate(['09:00','10:30','12:00','16:00']):
      bx=X+(i%2)*138;by=Y0+77+(i//2)*41
      picked=(i==1)
      col=(114,43,36) if picked and not mode else (39,83,68) if picked and mode else (39,44,52)
      rr(d,(bx,by,bx+132,by+34),7,col,(251,116,79) if picked and not mode else GREEN if picked and mode else None)
      txt(d,bx+13,by+9,hour,14,WH,True)
      if picked:txt(d,bx+117,by+17,"×" if not mode else "✓",16,(255,129,110) if not mode else GREEN,True,anchor="mm")
  elif key=='tablero':
    for i,s in enumerate(['Por hacer','En curso','Hecho']):
      bx=X+i*93;rr(d,(bx,Y0,bx+86,Y0+149),7,(34,40,48));txt(d,bx+8,Y0+11,s,11,MUT,True)
      for j in range(3):
       if (j==1 and i in [0,2]) or (j==2 and i>0):continue
       if i==0 and j==0 and mode:continue
       by=Y0+35+j*33;rr(d,(bx+5,by,bx+81,by+28),5,(50,56,66));line(d,[(bx+12,by+8),(bx+68,by+8)],MUT,2);dot(d,bx+14,by+19,[(250,136,63),(170,160,240),(85,205,147)][i],3);line(d,[(bx+24,by+19),(bx+56,by+19)],(103,110,117),1)
    if mode:
      p=ease((t-(4 if mode==1 else 10))/.8)
      bx=X+min(2,mode)*93*p
      if mode==2:bx=X+93+93*p
      by=Y0+112
      rr(d,(bx+5,by,bx+81,by+30),5,shade(O,.55),O)
      txt(d,bx+14,by+8,"Pendiente #1",10,WH,True)
  elif key=='procesos':
    # three nodes + moving connector dot
    for i,(label,ic) in enumerate([('Correo','@'),('Reglas','≡'),('Arribos','✓')]):
      bx=X+i*95;by=Y0+28;rr(d,(bx,by,bx+83,by+84),9,(51,52,64),(O if mode else (88,88,98)))
      txt(d,bx+42,by+27,ic,25,(255,151,69) if mode else MUT,True,anchor="mm")
      txt(d,bx+42,by+65,label,12,WH,True,anchor="mm")
      if i<2:line(d,[(bx+83,by+42),(bx+95,by+42)],O if mode else (85,85,92),2)
    if mode:
      px=X+40+190*((t*.4)%1);dot(d,int(px),Y0+71,Y,5)
    rr(d,(X,Y0+124,X+275,Y0+155),6,(40,46,52));txt(d,X+12,Y0+132,"Regla: fecha prevista de arribo" if mode else "Captura: factura por factura",12,WH)
  elif key=='sistema':
    for i,(label,metric) in enumerate([('Compras','Órdenes'),('Almacén','Inventario'),('Ventas','Pedidos'),('Dirección','Indicadores')]):
      bx=X+(i%2)*139;by=Y0+(i//2)*77
      rr(d,(bx,by,bx+132,by+69),8,(40,45,53), O if mode and i==3 else None)
      txt(d,bx+10,by+11,label,13,WH,True);txt(d,bx+10,by+31,metric,11,MUT);dot(d,bx+116,by+15,GREEN if mode else (255,112,83),4)
      if mode:
        line(d,[(bx+10,by+53),(bx+70+int(25*math.sin(i+t)),by+53)],O,3)
    if mode:line(d,[(X+132,Y0+34),(X+139,Y0+34)],O,2);line(d,[(X+132,Y0+111),(X+139,Y0+111)],O,2)
  elif key=='academia':
    txt(d,X+3,Y0+2,'Alumno / mensualidad',13,WH,True);txt(d,X+272,Y0+2,'Estado',12,MUT,anchor='ra')
    for i,(name,state) in enumerate([('Lucía','Pagado'),('Mateo','Pendiente'),('Sofía','Por revisar'),('Emilio','Pagado')]):
      by=Y0+26+i*32;rr(d,(X,by,X+275,by+27),6,(41,47,56))
      dot(d,X+14,by+13,[data['color'],(107,156,240),(217,163,111),(124,194,153)][i],5);txt(d,X+28,by+6,name,12,WH,True)
      if i==1 and mode==2:state='Pagado'
      if i==2 and mode:state='Inscrito'
      col=GREEN if state in ['Pagado','Inscrito'] else Y
      txt(d,X+263,by+7,state,11,col,True,anchor='ra')
  # status banner
  status=DATA[key]['tags'][mode]
  rr(d,(X,y+213,X+275,y+239),7,shade((243,100,71) if not mode else GREEN,.24))
  dot(d,X+13,y+226,(255,112,88) if mode==0 else GREEN,4)
  txt(d,X+26,y+219,status,11,(255,159,132) if mode==0 else (131,240,173),True)

def frame(key,t,poster=False):
 data=DATA[key];mode=0 if t<4 else 1 if t<10 else 2
 im=BASE.copy();d=ImageDraw.Draw(im)
 # dotted background and runner bands, purposeful atmosphere
 for k in range(43):
   x=(k*127+37)%W;y=150+(k*79)%365
   c=(63,52,43) if k%6==0 else (37,39,44)
   if k%6==0:dot(d,x,int(y+3*math.sin(t*.8+k)),c,2)
   else:dot(d,x,y,c,1)
 draw_logo(im,d)
 rr(d,(426,23,517,51),9,(40,39,39),(104,70,42))
 txt(d,471,37,"NIVEL "+data['num'],11,(255,171,98),True,anchor='mm')
 d.line([(26,66),(517,66)],fill=(57,52,50),width=1)
 txt(d,28,81,data['name'],12,(255,149,67),True)
 hd=data['hook'] if mode==0 or poster else data['middle'] if mode==1 else data['end']
 wrap_title(d,hd[0],100);wrap_title(d,hd[1],145)
 # stage occupies lower center. Panel x> hero, character on platform lower left.
 draw_stage(im,d,t,mode,key)
 panel_y=212+2.6*math.sin(t*2)
 panel(d,key,t,mode,205,int(panel_y))
 # orange HUD line & node linking hero to panel
 if mode:
   px=171+int(10*math.sin(t*6));line(d,[(px,409),(192,409),(207,396)],O,2);dot(d,207,396,Y,4)
 # blocking protagonist, body actions
 hero_x=101+int(8*math.sin(t*3))+int(10*ease((t-4)/2))
 char(d,hero_x,510,65,t,mode,data['color'])
 # small helper robot arrives a bit as solution at t4
 if mode:
   x=403+int(15*(1-ease((t-4)/1.2)))
   char(d,x,514,35,t,mode,O,bot=True)
 # floating visual token near character
 if not mode:
   ring(d,143,285,17,(255,106,77));txt(d,143,284,'!',24,(255,127,98),True,anchor='mm')
 else:
   ring(d,143,285,17,GREEN);txt(d,143,284,'✓',23,GREEN,True,anchor='mm')
 # footer info and stage progress
 d.line([(27,563),(517,563)],fill=(52,52,58),width=1)
 txt(d,28,579,['01  /  EL PROBLEMA','02  /  LA SOLUCIÓN','03  /  PONLO A PRUEBA'][mode],11,(255,151,72),True)
 text=data['sub'][mode]
 sz=17
 while d.textlength(text,font=font(sz))>488:sz-=1
 txt(d,28,597,text,sz,WH)
 if mode==2:
  rr(d,(28,629,237,658),8,O)
  txt(d,132,643,"EXPLORA LA DEMO  →",11,K,True,anchor='mm')
 else:
  txt(d,28,642,"SOLVERA LABS   /   MISIÓN EMPRESARIAL",10,MUT,True)
 for i in range(3):
   a=407+i*37
   rr(d,(a,641,a+31,647),3,(60,56,53))
   if i<mode:rr(d,(a,641,a+31,647),3,O)
   if i==mode:
     dur=[4,6,5][i];start=[0,4,10][i]
     f=min(1,max(.12,(t-start)/dur));rr(d,(a,641,a+max(5,int(31*f)),647),3,Y)
 return im

def render(key):
 dest=DIR/(key+'.mp4')
 # H.264 even dimensions, streaming friendly, silent intentional.
 cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','26','-pix_fmt','yuv420p','-movflags','+faststart',str(dest)]
 p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
 for i in range(FPS*DURATION):
    p.stdin.write(frame(key,i/FPS).tobytes())
 p.stdin.close()
 if p.wait():raise RuntimeError("ffmpeg failed")
 frame(key,7,poster=True).save(DIR/(key+'.webp'),'WEBP',quality=87,method=5)
 print(key,dest.stat().st_size,flush=True)

if __name__=='__main__':
 if len(sys.argv)==1:
   print('Usage: python scripts/demo-world/render.py [web|asistente|agenda|tablero|procesos|sistema|academia|preview] ...')
   sys.exit(0)
 if sys.argv[1]=='preview':
   for key in DATA:frame(key,7,True).save(DIR/(key+'-test.jpg'),quality=90)
 else:
   for key in sys.argv[1:]: render(key)
