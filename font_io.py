"""Convert local TMP sheets to editable outlines and compile replacement sheets."""
import base64, gzip, io, json, sys, unicodedata
from pathlib import Path
import numpy as np
from PIL import Image, ImageFont
from fontTools.ttLib import TTFont

def encoded(b):
    return base64.b64encode(b).decode()

def export(root, name):
    import UnityPy
    import contourpy
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    assets = {}
    for file in ('sharedassets0.assets','sharedassets1.assets','sharedassets2.assets','resources.assets'):
        if not (root/file).exists(): continue
        env=UnityPy.load(str(root/file))
        for o in env.objects:
            if o.type.name=='Font':
                f=o.read()
                if f.m_FontData: assets[f.m_Name]=bytes(f.m_FontData)
        textures={o.path_id:o for o in env.objects if o.type.name=='Texture2D'}
        for obj in env.objects:
            if obj.type.name!='MonoBehaviour': continue
            d=obj.get_raw_data()
            if len(d)<300 or d[32:32+int.from_bytes(d[28:32],'little')]!=name.encode():continue
            pair=tables(d)
            if not pair or pair[1] not in textures:continue
            key=name.split(' SDF')[0]
            key={'NotoSansKR':'NotoSansKR-VariableFont_wght','goth-byte_UI':'goth-byte','textmachine_handwriting_simple':'textmachine_handwriting','textmachine_handwriting_mother':'textmachine_handwriting'}.get(key,key)
            if key in assets:
                data=assets[key]
                print(json.dumps(dict(kind='original',body=encoded(data),ext='otf' if data[:4]==b'OTTO' else 'ttf')))
                return
            chars=pair[0]
            a=np.asarray(textures[pair[1]].read().image.getchannel('A'))[::-1]
            scale=700/chars['A'][9]
            glyphs={'.notdef':TTGlyphPen(None).glyph()}
            advances={'.notdef':(500,0)}
            cmap={}
            for c,g in chars.items():
                if ord(c)<32 or 0xd800<=ord(c)<=0xdfff: continue
                _,_,_,left,top,adv,x,y,w,h,*_=g
                pen=TTGlyphPen(None)
                if w and h:
                    mask=np.pad(a[y:y+h,x:x+w],1)
                    for line in contourpy.contour_generator(z=mask).lines(127.5):
                        pts=[(round((left+u-.5)*scale),round((top-h+v-.5)*scale)) for u,v in line[:-1]]
                        if len(pts)<3:continue
                        pen.moveTo(pts[-1])
                        for pt in reversed(pts[:-1]):pen.lineTo(pt)
                        pen.closePath()
                label='uni%04X'%ord(c)
                cmap[ord(c)]=label
                glyphs[label]=pen.glyph()
                advances[label]=(max(0,round(adv*scale)),round(left*scale))
            fb=FontBuilder(1000,isTTF=True)
            fb.setupGlyphOrder(list(glyphs))
            fb.setupCharacterMap(cmap)
            fb.setupGlyf(glyphs)
            fb.setupHorizontalMetrics(advances)
            fb.setupHorizontalHeader(ascent=950,descent=-300)
            fb.setupNameTable(dict(familyName=name+' Rebuilt',styleName='Regular'))
            fb.setupOS2(sTypoAscender=950,sTypoDescender=-300,usWinAscent=1050,usWinDescent=350)
            fb.setupPost()
            out=io.BytesIO()
            fb.save(out)
            print(json.dumps(dict(kind='rebuilt',ext='ttf',body=encoded(out.getvalue()))))
            return
    raise ValueError('Font not found')

def compile_font(path,name,cap,pad,side,requested):
    from scipy.ndimage import distance_transform_edt as edt
    if side not in (128,256,512,1024,2048) or not 4<=cap<=200 or not 0<=pad<=32:raise ValueError('Invalid size')
    data=path.read_bytes()
    if data[:4] not in (b'OTTO',b'\0\1\0\0',b'true'): raise ValueError('Expected TTF or OTF')
    cmap=TTFont(io.BytesIO(data)).getBestCmap()
    def load(px): return ImageFont.truetype(io.BytesIO(data),px,layout_engine=ImageFont.Layout.BASIC)
    ref=load(128)
    def height(c):
        box=ref.getbbox(c,anchor='ls')
        return box[3]-box[1]
    px=round(cap*128/max(32,height('A') if 65 in cmap else 92))
    f=load(px)
    rho=name.startswith('Rho')
    wanted=set(requested) | {chr(i) for i in cmap if 32<=i<256}
    if len(cmap)<=300:wanted.update(map(chr,cmap))
    wanted=sorted(c for c in wanted if ord(c) in cmap and c.isprintable() and ord(c)<=65535 and not (rho and unicodedata.normalize('NFD',c)!=c))
    if len(wanted)>4096:raise ValueError('More than 4096 glyphs requested')
    atlas=Image.new('L',(side,4096))
    metrics={}
    pages=[]
    glyphs=[]
    page=np.zeros((side,side),dtype=np.uint8)
    x=y=row=0
    def finish():
        pages.append(encoded(gzip.compress(page[::-1].tobytes(),mtime=0)))
        if len(pages)>12:raise ValueError('Font too large')
    for c in wanted:
        mask,(left,down)=f.getmask2(c,mode='L',anchor='ls')
        w,h=mask.size
        adv=f.getlength(c)
        if not w or not h:
            if c==' ':metrics[c]=[0,0,0,0,0,0,adv]
            continue
        if max(w,h)>512:raise ValueError('Oversized glyph')
        tile=np.asarray(mask,dtype=np.uint8).reshape(h,w)
        if tile.max()<32:continue
        gap=pad+1
        tw,th=w+gap*2,h+gap*2
        if max(tw,th)>side:raise ValueError('Oversized glyph')
        if x+tw>side:x=0;y+=row;row=0
        if y+th>side:
            finish()
            page.fill(0)
            x=y=row=0
        if len(pages)*side<4096:
            atlas.paste(Image.fromarray(tile),(x+gap,y+gap+side*len(pages)))
            metrics[c]=[x+gap,y+gap+side*len(pages),w,h,left,-down,adv]
        a=np.pad(tile.astype(float)/255,gap)
        if pad:
            inside=a>=.5
            dist=edt(inside)-edt(~inside)+np.where(inside,-.5,.5)
            dist=np.where((a>0)&(a<1),a-.5,dist)
            a=np.clip(.5+dist/(2*(pad+1)),0,1)
        page[y:y+th,x:x+tw]=np.rint(a*255).astype(np.uint8)
        glyphs.append([ord(c),len(pages),x+gap,side-y-gap-h,w,h,left,-down,adv])
        x+=tw;row=max(row,th)
    if not glyphs:raise ValueError('No usable glyphs')
    finish()
    out=io.BytesIO()
    mask=atlas.crop((0,0,side,min(4096,(len(pages)-1)*side+y+row)))
    img=Image.new('LA',mask.size,255);img.putalpha(mask);img.save(out,'PNG')
    print(json.dumps(dict(name=name,cap=cap,side=side,g=metrics,image=encoded(out.getvalue()),pages=pages,glyphs=glyphs,file=path.name)))

if sys.argv[2]=='export': export(Path(sys.argv[1]),sys.argv[3])
else: compile_font(Path(sys.argv[1]),sys.argv[3],int(sys.argv[4]),int(sys.argv[5]),int(sys.argv[6]),sys.stdin.buffer.read().decode('utf8'))
