"""Create branded presentation-style explainers while preserving original social assets and audio."""
from render import DATA, ROOT, W,H,FPS,DURATION, font, txt,rr,panel,logo, O, WH, K, MUT, GREEN, ease, dot, line
from PIL import Image,ImageDraw
import math, subprocess, sys
from pathlib import Path
DIR=ROOT/'public/world/pro';DIR.mkdir(parents=True,exist_ok=True)
DARK=(19,21,24);GRAY=(102,106,111);CREAM=(248,245,239);ORANGE=(226,105,29)
PALE=(255,226,200)
styles=[((226,165,119),(43,39,38),(229,115,49),False),((140,90,65),(37,32,33),(54,89,112),True),((220,162,127),(61,42,34),(204,113,73),True),((158,102,75),(32,36,40),(86,113,126),False),((235,190,145),(74,47,35),(204,122,58),False),((162,106,77),(37,30,32),(58,87,106),True),((222,163,123),(49,39,42),(184,100,69),True)]
def person(im,cx,base,height,t,mode,style):
    """Elegant two-dimensional corporate editorial illustration, natural proportions."""
    skin,hair,jacket,longhair=style
    S=3; w=220;h=340
    p=Image.new('RGBA',(w*S,h*S));d=ImageDraw.Draw(p)
    def poly(points,col):d.polygon([(round(x*S),round(y*S)) for x,y in points],fill=col)
    def el(box,col):d.ellipse(tuple(round(i*S) for i in box),fill=col)
    def ln(points,col,width):d.line([(round(x*S),round(y*S)) for x,y in points],fill=col,width=round(width*S),joint='curve')
    def capsule(a,b,r,col):
        ln([a,b],col,r*2);el((a[0]-r,a[1]-r,a[0]+r,a[1]+r),col);el((b[0]-r,b[1]-r,b[0]+r,b[1]+r),col)
    navy=(42,48,58); pants=(48,55,63); blouse=(246,241,233)
    # grounded shadow, shoes, tapered pants
    el((40,315,173,334),(51,45,39,33))
    poly([(74,180),(109,178),(111,244),(99,313),(81,313),(80,245)],pants)
    poly([(108,178),(142,179),(138,243),(147,312),(129,312),(112,247)],(57,62,69))
    poly([(80,311),(99,311),(104,321),(79,324),(64,322),(66,317)],navy)
    poly([(128,311),(147,311),(159,319),(158,324),(128,324)],navy)
    # back hair and neckline
    if longhair:
        el((74,22,150,111),hair);poly([(75,57),(145,48),(154,119),(133,130),(74,103)],hair)
    # far arm
    capsule((78,116),(65,166),12,jacket);capsule((65,166),(82,189),9,skin)
    # tapered jacket, shirt collar, subtle folds
    poly([(91,86),(126,85),(146,111),(142,190),(74,190),(70,116)],jacket)
    poly([(100,89),(119,89),(128,110),(119,183),(102,183),(93,110)],blouse)
    poly([(91,92),(102,105),(97,137),(82,111)],tuple(max(0,int(v*.83)) for v in jacket))
    poly([(126,92),(118,105),(122,137),(140,111)],tuple(max(0,int(v*.82)) for v in jacket))
    ln([(79,182),(98,182)],(36,43,48,90),2);ln([(125,182),(139,182)],(36,43,48,90),2)
    # head and neck
    poly([(102,67),(123,66),(124,95),(111,104),(100,94)],skin)
    el((83,19,137,83),skin);el((79,46,90,62),skin);el((131,46,142,62),skin)
    el((83,12,139,46),hair)
    poly([(83,31),(91,19),(139,28),(139,43),(124,35),(104,40),(87,49)],hair)
    if longhair:poly([(83,35),(88,42),(87,90),(77,83),(77,53)],hair)
    # minimal, mature features
    eye_y=49
    ln([(97,eye_y-4),(105,eye_y-5)],hair,1);ln([(118,eye_y-5),(126,eye_y-4)],hair,1)
    blink=int(t*10)%47==0
    for ex in (101,122):el((ex-1.6,eye_y,ex+1.6,eye_y+(1 if blink else 3.5)),hair)
    ln([(112,49),(109,58),(113,59)],tuple(max(0,int(v*.78)) for v in skin),1)
    if mode:ln([(104,65),(111,68),(119,64)],(106,60,46),2)
    else:ln([(105,66),(112,64),(119,65)],(106,60,46),2)
    # near arm gestures toward UI, small natural motion
    wave=3*math.sin(t*2.1)
    elbow=(149,150 if mode==0 else 139+wave)
    hand=(143,175 if mode==0 else 120+wave) if not mode else (191,112+wave if mode==1 else 151+wave)
    capsule((136,115),elbow,12,jacket);capsule(elbow,hand,9,skin)
    if mode==0:
        rr(d,(round((hand[0]-11)*S),round((hand[1]-20)*S),round((hand[0]+7)*S),round((hand[1]+9)*S)),5*S,(51,56,64))
    else:
        ln([hand,(hand[0]+12,hand[1]-5)],skin,5)
    p=p.resize((round(w*height/h),height),Image.Resampling.LANCZOS)
    im.paste(p,(int(cx-p.width*.48),int(base-height)),p)
def title(d,words,y=99):
    for i,s in enumerate(words):
        size=40
        while d.textlength(s,font=font(size,True))>485:size-=1
        txt(d,29,y+i*48,s,size,DARK,True)
def illustration(im,d,key,t,mode,top=214):
    data=DATA[key]
    rr(d,(26,top,518,548),20,(238,233,225))
    # clean graph paper marker and subtle abstract shapes
    d.ellipse((25,top+20,196,top+192),fill=(255,221,190))
    d.arc((41,top+41,180,top+180),10,280,fill=(229,143,78),width=2)
    for y in range(top+14,top+321,32):line(d,[(32,y),(510,y)],(231,226,217),1)
    # straight-on product screen, not game platform or robot
    panel(d,key,t,mode,200,top+35)
    person(im,110,top+328,290,t,mode,styles[int(data['num'])-1])
    if mode:
        rr(d,(36,top+15,166,top+40),12,(218,237,222))
        txt(d,101,top+27,"FLUJO ACTIVO",10,(38,104,72),True,anchor='mm')
    else:
        rr(d,(36,top+15,166,top+40),12,(255,221,195))
        txt(d,101,top+27,"HOY",10,(147,66,18),True,anchor='mm')
def frame(key,t):
    data=DATA[key];mode=0 if t<4 else 1 if t<10 else 2
    im=Image.new('RGB',(W,H),CREAM);d=ImageDraw.Draw(im)
    im.paste(logo,(27,24),logo);txt(d,64,22,"SOLVERA LABS",17,DARK,True)
    txt(d,64,42,"SOLUCIONES DIGITALES",10,GRAY,True)
    rr(d,(428,25,518,49),12,(255,224,196));txt(d,473,37,"CASO "+data['num'],10,(145,63,17),True,anchor='mm')
    line(d,[(27,68),(517,68)],(214,209,200))
    txt(d,29,83,data['name'],12,(177,75,11),True)
    title(d,data['hook'] if mode==0 else data['middle'] if mode==1 else data['end'],106)
    illustration(im,d,key,t,mode)
    line(d,[(28,567),(517,567)],(212,206,197))
    txt(d,29,579,['EL RETO','LA SOLUCIÓN','EL RESULTADO'][mode],12,(180,76,13),True)
    text=data['sub'][mode];size=17
    while d.textlength(text,font=font(size))>483:size-=1
    txt(d,29,600,text,size,DARK)
    if mode==2:
        rr(d,(29,632,253,659),8,(30,31,34));txt(d,141,645,"CONOCE LA SOLUCIÓN  →",10,WH,True,anchor='mm')
    else:txt(d,29,641,"SOLVERA LABS   /   DEMOSTRACIÓN",10,GRAY,True)
    for i in range(3):
        x=416+i*35
        rr(d,(x,642,x+26,646),2,(209,201,192))
        if i<=mode:rr(d,(x,642,x+26,646),2,ORANGE)
    return im
def thumbnail(key):
    # illustration bottom fixed in long frame; crop naturally but preserve full figures
    im=frame(key,7).crop((26,214,518,548))
    im.save(DIR/(key+'-card.webp'),'WEBP',quality=89,method=5)
def render(key):
    silent=DIR/(key+'-silent.mp4');dest=DIR/(key+'.mp4')
    cmd=['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-an','-c:v','libx264','-threads','2','-preset','veryfast','-crf','25','-pix_fmt','yuv420p','-movflags','+faststart',str(silent)]
    p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    for i in range(FPS*DURATION):p.stdin.write(frame(key,i/FPS).tobytes())
    p.stdin.close()
    if p.wait():raise RuntimeError('video encode failed')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(silent),'-i',str(ROOT/'public/world/voz'/f'{key}.mp4'),'-map','0:v:0','-map','1:a:0','-c','copy','-t','15','-movflags','+faststart',str(dest)],check=True)
    silent.unlink()
    frame(key,7).save(DIR/(key+'.webp'),'WEBP',quality=88,method=5)
    thumbnail(key)
    print(key,dest.stat().st_size,flush=True)
def hero():
    im=Image.new('RGB',(1060,760),(245,241,235));d=ImageDraw.Draw(im)
    d.ellipse((-105,-85,490,510),fill=(255,223,196))
    d.ellipse((780,400,1125,800),fill=(235,229,220))
    rr(d,(205,73,965,645),32,(227,221,211))
    rr(d,(190,58,950,630),30,(24,29,35))
    rr(d,(211,79,929,133),18,(38,43,50))
    for i,c in enumerate([(242,113,65),(235,179,89),(90,187,137)]):dot(d,237+i*17,105,c,5)
    txt(d,301,93,"SOLVERA   /   OPERACIÓN",18,(248,245,240),True)
    txt(d,236,169,"Tu negocio, conectado",32,WH,True)
    txt(d,237,209,"Vista ilustrativa",14,(173,180,189))
    for i,(label,sub) in enumerate([("Clientes","Atención y ventas"),("Citas","Reservas y agenda"),("Operación","Tareas y procesos")]):
        x=234+i*226
        rr(d,(x,247,x+209,360),14,(42,48,57))
        txt(d,x+16,263,label,20,WH,True);txt(d,x+16,299,sub,13,(173,180,189));line(d,[(x+16,339),(x+187,339)],(255,146,61),3)
    rr(d,(234,382,677,591),18,(40,45,53));txt(d,254,402,"Actividad de tu equipo",19,WH,True)
    for i,v in enumerate([.38,.56,.45,.76,.67,.90,.82]):
        x=255+i*55;rr(d,(x,562-115*v,x+30,562),5,(232,116,38) if i==5 else (98,105,113))
    rr(d,(694,382,906,591),18,(40,45,53));txt(d,713,402,"Seguimiento",17,WH,True)
    for i,s in enumerate(["Mensajes","Citas","Proyectos"]):
        yy=446+i*37;dot(d,718,yy+10,(90,199,142),5);txt(d,733,yy,s,16,WH)
    person(im,142,716,482,7,1,styles[1]);person(im,898,725,435,7,1,styles[0])
    im.save(DIR/'hero.webp','WEBP',quality=90,method=5)
if __name__=='__main__':
    hero()
    if 'preview' in sys.argv:
        frame('asistente',6).save(DIR/'preview.png')
    else:
        for key in DATA:render(key)
