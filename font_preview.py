"""Read static TMP glyphs from the local White Knuckle installation for preview."""
import base64, io, json, struct, sys, unicodedata
from pathlib import Path
import UnityPy
from PIL import Image, ImageDraw

def tables(d):
    def number(i):
        return struct.unpack_from('<i', d, i)[0]
    for j in range(240, min(800, len(d)-4), 4):
        count = number(j)
        end = j+4+52*count
        if not 20 < count < 10000 or end+24 > len(d) or not 20 < number(end) < 10000:
            continue
        z = end+4+16*number(end)
        if z+48 > len(d) or number(z)!=1 or number(z+4)!=0 or not 0 <= number(z+40) <= 32:
            continue
        glyphs = {g[0]:g for g in (struct.unpack_from('<I5f4ifii',d,j+4+i*52) for i in range(count))}
        chars = {chr(c):glyphs[g] for _,c,g,_ in (struct.unpack_from('<4I',d,end+4+i*16) for i in range(number(end))) if g in glyphs and c <= 0xffff}
        if 'A' in chars and 'O' in chars:
            return chars,number(z+8),number(z+40)

def preview(name,chars,texture):
    src=texture.image.getchannel('A').point(lambda a:max(0,min(255,(a-115)*10)))
    cap=chars['A'][9]
    if not 4<=cap<=200:return
    atlas=Image.new('L',(1024,4096))
    metrics={}
    x=y=row=0
    for ch in dict.fromkeys(''.join(c for c in chars if ord(c)<512)+'ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç'):
        base=unicodedata.normalize('NFD',ch)
        key=ch if ch in chars else base[0]
        if key not in chars and name.startswith('Rho'):key=key.upper()
        if key not in chars:continue
        _,_,_,left,top,advance,u,v,w,h,*_=chars[key]
        if not (0<=w<512 and 0<=h<512):continue
        image=src.crop((u,src.height-v-h,u+w,src.height-v))
        if len(base)>1 and ch not in chars and not name.startswith('Rho'):
            if key=='i' and 'x' in chars:
                trim=max(0,h-chars['x'][9]);image=image.crop((0,trim,w,h));h-=trim;top-=trim
            below=key in 'Cc'
            extra=max(3,round(cap*.27))
            width=max(w,round(cap*.42))
            layer=Image.new('L',(width,h+extra))
            shift=(width-w)//2
            layer.paste(image,(shift,0 if below else extra))
            left-=shift
            if not below:top+=extra
            draw=ImageDraw.Draw(layer)
            points={'́':[(-.06,.16),(.07,.04)],'̀':[(.06,.16),(-.07,.04)],'̂':[(-.12,.16),(0,.05),(.12,.16)],'̃':[(-.14,.14),(-.07,.07),(.07,.14),(.14,.07)],'̧':[(0,0),(-.03,.08),(.06,.12),(-.04,.22)]}
            if base[1] in points:
                draw.line([(round(width/2+a*cap),round((h-1 if below else 0)+b*cap)) for a,b in points[base[1]]],255,max(1,round(cap*.075)))
            else:
                for k in [-.1,.1]:
                    draw.line((width/2+k*cap,extra*.3,width/2+k*cap,extra*.65),255,max(1,round(cap*.09)))
            image=layer
        w,h=image.size
        if x+w>=1024:x=0;y+=row+2;row=0
        if y+h>=4096:break
        atlas.paste(image,(x,y));metrics[ch]=[x,y,w,h,left,top,advance];x+=w+2;row=max(row,h)
    out=io.BytesIO()
    mask=atlas.crop((0,0,1024,y+row));img=Image.new('LA',mask.size,255);img.putalpha(mask);img.save(out,'PNG')
    return dict(name=name,cap=cap,g=metrics,image=base64.b64encode(out.getvalue()).decode())

if len(sys.argv)>2:
    exec(FONT_IO)
    sys.exit(0)
root=Path(sys.argv[1])
meta=UnityPy.load(str(root/'globalgamemanagers.assets'))
scripts={o.path_id:o.read().m_ClassName for o in meta.objects if o.type.name=='MonoScript'}
result={}
assets={}
refs=set()
def usage(obj,file,data):
    length=struct.unpack_from('<I',data,88)[0]
    end=(92+length+3)&~3
    if not 0<length<16384 or end+204>len(data):return
    text=data[92:92+length].decode(errors='replace')
    if not any(c.isalpha() for c in text):return
    file_id,asset=struct.unpack_from('<iq',data,end+4)
    ext=obj.assets_file.externals
    if not 0<=file_id<=len(ext):return
    target=Path(ext[file_id-1].path).name if file_id else file
    size=struct.unpack_from('<f',data,end+192)[0]
    if not 0<size<=512:size=0
    w=h=0
    try:
        go=obj.assets_file.objects[struct.unpack_from('<q',data,4)[0]].read()
        rect=go.m_Component[0].component.deref()
        if rect.type.name=='RectTransform':
            r=rect.read()
            if r.m_AnchorMin.x==r.m_AnchorMax.x:w=round(r.m_SizeDelta.x)
            if r.m_AnchorMin.y==r.m_AnchorMax.y:h=round(r.m_SizeDelta.y)
    except (AttributeError,KeyError,IndexError,ValueError,OverflowError):pass
    refs.add((target,asset,text,round(size,2),max(0,w),max(0,h)))

for file in sorted([p.name for p in root.glob('sharedassets*.assets')]+[p.name for p in root.glob('level[0-9]*') if p.suffix=='']+['resources.assets']):
    if not (root/file).exists():continue
    env=UnityPy.load(str(root/file))
    textures={o.path_id:o for o in env.objects if o.type.name=='Texture2D'}
    for obj in env.objects:
        if obj.type.name!='MonoBehaviour':continue
        data=obj.get_raw_data()
        if len(data)<92:continue
        kind=scripts.get(struct.unpack_from('<q',data,20)[0])
        if kind in ('TextMeshProUGUI','TextMeshPro'):usage(obj,file,data)
        if len(data)<300 or kind!='TMP_FontAsset':continue
        name=data[32:32+struct.unpack_from('<I',data,28)[0]].decode(errors='replace')
        assets[file,obj.path_id]=name
        pair=tables(data)
        if pair and pair[1] in textures and name not in result:
            item=preview(name,pair[0],textures[pair[1]].read())
            if item:result[name]=dict(item,pad=pair[2],side=textures[pair[1]].read().m_Width)
for target,asset,text,size,w,h in sorted(refs):
    name=assets.get((target,asset))
    if name in result:
        result[name].setdefault("uses",[]).append([text,size,w,h])
print(json.dumps(list(result.values())))
