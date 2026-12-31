#!/usr/bin/env python3
"""Render original game sprites and rooms as continuous 24fps H.264 clips.
Build-only, offline, deterministic: no player profile or external service.
"""
from pathlib import Path
import sys, subprocess, json, math, random
from PIL import Image, ImageDraw, ImageOps, ImageEnhance
root=Path(__file__).resolve().parents[1]
bundle=Path(sys.argv[1]); dest=bundle/'assets/awakening-video';dest.mkdir(parents=True,exist_ok=True)
data=json.loads(subprocess.check_output(['node',str(root/'android-offline/web/sprite.mjs'),str(bundle/'index.html')]))
sprite=Image.new('RGBA',(data['width'],data['height']))
from PIL import ImageColor
sprite.putdata([ImageColor.getcolor(p,'RGBA') if p else (0,0,0,0) for p in data['pixels']])
shadow=ImageOps.colorize(sprite.convert('L'),'#100b20','#8776ae').convert('RGBA');shadow.putalpha(sprite.getchannel('A'));shadow=ImageOps.mirror(shadow)
W,H,FPS=480,270,24
rooms=['throne','observatory','rest','study','archive','forge','gatehouse','refectory','cloister','vault']
backgrounds={r:ImageOps.fit(Image.open(bundle/'assets/citadel'/f'{r}.webp').convert('RGB'),(W,H)) for r in rooms}
rng=random.Random(3107);dust=[(rng.randrange(W),rng.randrange(H),rng.uniform(3,14),rng.randrange(1,3)) for _ in range(55)]
def ease(x):x=max(0,min(1,x));return x*x*(3-2*x)
def actor(frame,img,x,y,scale=2.2,angle=0,stride=0,swing=0):
    # Articulated sprite: preserve the original head/torso; animate arms and feet
    # independently instead of treating the whole character as a moving card.
    rig=Image.new('RGBA',(44,56))
    core=img.copy()
    if stride or swing:
        parts=[((0,18,8,38),(6,18),swing),((24,18,32,38),(30,18),-swing),
               ((5,34,16,52),(11,34),stride),((16,34,27,52),(22,34),-stride)]
        for box,_,_ in parts:core.paste((0,0,0,0),box)
        rig.paste(core,(6,0),core)
        for box,pos,rot in parts:
            limb=img.crop(box);piece=limb.rotate(rot,Image.Resampling.NEAREST,expand=True)
            rig.paste(piece,(round(pos[0]-(piece.width-limb.width)/2),round(pos[1]-(piece.height-limb.height)/2)),piece)
    else:rig.paste(img,(6,0),img)
    a=rig.resize((round(rig.width*scale),round(rig.height*scale)),Image.Resampling.NEAREST)
    if angle:a=a.rotate(angle,Image.Resampling.NEAREST,expand=True)
    dr=ImageDraw.Draw(frame);dr.ellipse((x-25,y-5,x+25,y+5),fill='#08070e')
    frame.paste(a,(round(x-a.width/2),round(y-a.height+3)),a)
def sword(d,x,y,ang,dark=False):
    a=math.radians(ang);end=(x+math.cos(a)*53,y+math.sin(a)*53)
    d.line((x,y,*end),fill='#21172e' if dark else '#c3c0d2',width=5)
    d.line((x,y,*end),fill='#8f78b9' if dark else '#f7d8b7',width=2)
    d.ellipse((x-4,y-4,x+4,y+4),fill='#ad8559')
def glow(frame,x,y,r,color,amount):
    overlay=Image.new('RGBA',(W,H));d=ImageDraw.Draw(overlay)
    for k in range(5,0,-1):
        radius=r*k/5;d.ellipse((x-radius,y-radius,x+radius,y+radius),fill=(*color,round(amount*(6-k)/11)))
    frame.paste(overlay,(0,0),overlay)
def render(kind,room,t,duration,level=2):
    u=t/duration; scene=kind
    if kind=='prologue':scene='duel' if t<15 else 'fall' if t<19 else 'wake';room='throne' if t<19 else 'rest'
    bright=.30+.12*u
    if scene in ('repair','open','wake'):bright+=.52*ease((u-.35)/.65)
    if scene=='duel':bright=.30
    bg=ImageEnhance.Brightness(backgrounds[room]).enhance(bright)
    f=bg.copy();d=ImageDraw.Draw(f);floor=224
    for x,y,s,r in dust:
        xx=(x+7*t)%W;yy=(y-s*t)%H;d.ellipse((xx,yy,xx+r,yy+r),fill='#79728a')
    if scene in ('duel','rank'):
        if scene=='duel':
            # Approach, feint, three clashes, retreat. Dark double is exact reflected sprite.
            approach=ease(t/3);beat=max(0,t-3)%3.4;rush=math.sin(math.pi*min(1,beat/2.5))**2 if t>3 else 0
            x=115+38*approach+39*rush;z=W-x;ang=-75+151*rush
        else:x=125+55*ease(u);z=W-x;ang=-70+95*ease(u)
        d.line((240,18,240,220),fill='#665286',width=2)
        actor(f,sprite,x,floor+math.sin(t*7)*2,2.4,-7*rush if scene=='duel' else 0,15*math.sin(t*7)*rush if scene=='duel' else 0,30*rush if scene=='duel' else 0)
        actor(f,shadow,z,floor-math.sin(t*7)*2,2.4,7*rush if scene=='duel' else 0,-15*math.sin(t*7)*rush if scene=='duel' else 0,-30*rush if scene=='duel' else 0)
        d=ImageDraw.Draw(f);sword(d,x+22,floor-57,ang);sword(d,z-22,floor-57,180-ang,True)
        if scene=='duel' and rush>.83:
            glow(f,240,163,36,(231,185,139),110);d=ImageDraw.Draw(f)
            for i in range(14):
                a=i*2.399+t;length=(rush-.8)*150
                d.line((240,163,240+math.cos(a)*length,163+math.sin(a)*length),fill='#f4c996',width=2)
    elif scene=='fall':
        k=ease((t-15)/3);actor(f,sprite,187+30*k,floor+8*k,2.4,70*k);actor(f,shadow,333,floor,2.4);d=ImageDraw.Draw(f)
        for i in range(12):
            x=240+(i-6)*k*24;y=38+i*14+38*k;d.polygon([(x,y),(x+8,y+12),(x-4,y+18)],fill='#675a84')
    elif scene=='wake':
        k=ease((t-19)/4);glow(f,315,120,88,(247,176,107),int(125*k));actor(f,sprite,220,floor,2.4,65*(1-k))
    elif scene=='repair':
        # Hammer swings on the room's workbench; dust clears as masonry is restored.
        x=175;actor(f,sprite,x,floor,2.3,-4*math.sin(t*6),0,28*math.sin(t*5))
        d=ImageDraw.Draw(f);d.rectangle((264,175,357,224),fill='#3a333a',outline='#81758b',width=2)
        for row in range(level+1):
            y=175-row*17
            for col in range(4):
                if u>(row*4+col)/25:
                    xx=266+col*23;d.rectangle((xx,y,xx+21,y+15),fill='#716577',outline='#978a9a')
        a=-1.85+1.6*math.sin(t*5);hx=x+25+math.cos(a)*48;hy=floor-58+math.sin(a)*48
        d.line((x+25,floor-58,hx,hy),fill='#b39263',width=5);d.rectangle((hx-10,hy-5,hx+10,hy+5),fill='#b8a9b5')
        if math.sin(t*5)>.85:glow(f,hx,hy,24,(255,190,103),100)
    elif scene=='open':
        k=ease((u-.15)/.62);d.rectangle((187,62,293,225),fill='#100b1b',outline='#a18da8',width=4)
        width=round(51*(1-k));d.rectangle((190,65,190+width,222),fill='#403143',outline='#766479');d.rectangle((290-width,65,290,222),fill='#403143',outline='#766479')
        glow(f,240,144,75,(220,179,128),round(100*k));actor(f,sprite,110+107*k,floor,2.1-.35*k,math.sin(t*8)*3,18*math.sin(t*8)*(1-k),12*math.sin(t*8)*(1-k))
    elif scene=='tree':
        d=ImageDraw.Draw(f);k=ease(u)
        for i in range(10):
            x=240+(i-4.5)*26;y=95+abs(i-4.5)*8
            d.line((240,208,240+(i-4.5)*12,145,x,y),fill='#836a9e',width=4)
            if k>i/12:glow(f,x,y,20,(190,166,255),120)
        actor(f,sprite,105,floor,2)
    elif scene=='wardrobe':
        actor(f,sprite,190,floor,2.4)
        d=ImageDraw.Draw(f);y=145-18*math.sin(math.pi*u);d.polygon([(280,y),(305,y-13),(330,y),(345,y+35),(327,y+46),(326,y+77),(285,y+77),(285,y+46),(265,y+35)],fill='#6b506d',outline='#dcbb92',width=2)
        glow(f,305,y+30,83,(206,163,255),round(105*ease(u)))
    elif scene=='seal':
        actor(f,sprite,118,floor,2.1);r=36+7*math.sin(t*2);glow(f,265,118,78,(232,185,112),120);d=ImageDraw.Draw(f)
        d.ellipse((265-r,118-r,265+r,118+r),outline='#e3c18c',width=3)
        d.polygon([(265,118-r),(265+r*.65,118),(265,118+r),(265-r*.65,118)],outline='#f4d2a0',width=3)
    else:
        x=150+155*ease(u) if scene=='walk' else 220;dy=8*math.sin(t*5) if scene=='train' else 2*math.sin(t*3);actor(f,sprite,x,floor+dy,2.3,math.sin(t*8)*4 if scene=='walk' else 0,20*math.sin(t*8) if scene=='walk' else 0,15*math.sin(t*8) if scene in ('walk','train','write') else 0)
        d=ImageDraw.Draw(f)
        if scene=='write':
            d.rectangle((254,178,327,210),fill='#6e4f43');d.polygon([(252,175),(288,169),(326,175),(290,195)],fill='#e8cc9f');d.line((275+30*u,184,289+30*u,175),fill='#2d2034',width=2)
        elif scene in ('quiet','care'):glow(f,x,174,58,(166,140,225),round(65+40*math.sin(math.pi*u)))
    # Subtle camera move and letterbox, fade only at start/end.
    zoom=1+.035*ease(u);rw,rh=round(W*zoom),round(H*zoom);f=f.resize((rw,rh),Image.Resampling.BICUBIC).crop(((rw-W)//2,(rh-H)//2,(rw+W)//2,(rh+H)//2))
    fade=min(1,t/.35,(duration-t)/.4);f=ImageEnhance.Brightness(f).enhance(fade)
    d=ImageDraw.Draw(f);d.rectangle((0,0,W,9),fill='#08070c');d.rectangle((0,H-10,W,H),fill='#08070c');return f
def encode(key,kind,room,duration,fx,level=2):
    path=dest/(key+'.mp4');audio=bundle/'assets/awakening-foley'/f'{fx}.mp3'
    delays=[0] if kind not in ('repair','prologue') else ([900,2200,3500,4800,6100] if kind=='repair' else [4200,7600,11000,14200])
    # Render a finite audio track separately. Mixing/padding inside the raw
    # frame pipe can starve video input on some FFmpeg versions.
    track=dest/(key+'.wav')
    if len(delays)>1:
        mix='[0:a]asplit='+str(len(delays))+''.join(f'[s{i}]' for i in range(len(delays)))+';'+''.join(f'[s{i}]adelay={delay}:all=1[a{i}];' for i,delay in enumerate(delays))+''.join(f'[a{i}]' for i in range(len(delays)))+f'amix=inputs={len(delays)}:normalize=0,apad=whole_dur={duration},atrim=duration={duration},volume=0.55[outa]'
    else:mix=f'[0:a]apad=whole_dur={duration},atrim=duration={duration},volume=0.55[outa]'
    subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(audio),'-filter_complex',mix,'-map','[outa]','-t',str(duration),'-ar','44100','-ac','2',str(track)],check=True)
    args=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-i',str(track),'-map','0:v','-map','1:a','-t',str(duration),'-c:v','libx264','-preset','ultrafast','-crf','25','-pix_fmt','yuv420p','-profile:v','baseline','-c:a','aac','-b:a','64k','-movflags','+faststart','-threads','2',str(path)]
    with subprocess.Popen(args,stdin=subprocess.PIPE) as p:
        for i in range(duration*FPS):p.stdin.write(render(kind,room,i/FPS,duration,level).tobytes())
        p.stdin.close()
        if p.wait():raise RuntimeError(key)
    track.unlink()
    if path.stat().st_size>8*1024*1024:raise RuntimeError('oversize video '+key)
    print(key,path.stat().st_size,flush=True)
encode('prologue','prologue','throne',25,'clash')
for r in rooms:
    encode('open-'+r,'open',r,9,'door')
    for level in (2,3):encode(f'repair-{r}-{level}','repair',r,10,'hammer',level)
for k,r,fx in [('rank','throne','mirror'),('tree','throne','glow'),('wardrobe','rest','glow'),('seal','throne','glow')]:encode(k,k,r,8,fx)
for k,r in [('care','rest'),('walk','gatehouse'),('quiet','cloister'),('write','study'),('train','forge')]:encode('action-'+k,k,r,3,'glow')
