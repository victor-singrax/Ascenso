using System;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.TextCore;

// Extend only the in-memory static atlas. TMP's normal fallback stays available.
internal static class Accents {
    static readonly HashSet<TMP_FontAsset> seen = new HashSet<TMP_FontAsset>();
    const string letters = "ÁÀÂÃÉÊÍÓÔÕÚÜÇáàâãéêíóôõúüç";
    const string bases   = "AAAAEEIOOOUUCaaaaeeiooouuc";
    public static void Ensure(TMP_FontAsset f) {
        if (!f || !seen.Add(f)) return;
        try {
            if (f.atlasPopulationMode != AtlasPopulationMode.Static || !f.HasCharacter('A') || !f.HasCharacter('O')) return;
            // Rho is a fictional alphabet. Reuse symbols without adding accent marks.
            if (f.name=="Rho SDF" || f.name=="Rho SDF Glow") {
                for(int i=0;i<letters.Length;i++) {
                    TMP_Character original;
                    if(!f.characterLookupTable.TryGetValue(bases[i],out original))
                        original=f.characterLookupTable[char.ToUpperInvariant(bases[i])];
                    Alias(f,bases[i],original);
                    Alias(f,letters[i],original);
                }
                return;
            }
            var source=f.atlasTextures[0];
            int w=source.width,h=source.height,p=f.atlasPadding;
            if(w*h>16777216 || w<64 || h<64) return;
            int cap=f.characterLookupTable['A'].glyph.glyphRect.height;
            if(cap<5) return;
            Color32[] src=null;
            byte[] dst=null;
            int x=p+1,y=p+1,row=0,index=f.atlasTextures.Length;
            var added=new List<TMP_Character>();
            for(int i=0;i<letters.Length;i++) {
                TMP_Character b;
                if(f.HasCharacter(letters[i]) || !f.characterLookupTable.TryGetValue(bases[i],out b)) continue;
                var g=b.glyph; var r=g.glyphRect; var m=g.metrics;
                if(g.atlasIndex!=0 || r.width<1 || r.height<1) continue;
                if(src==null) { src=Read(source); dst=new byte[w*h]; }
                bool below=bases[i]=='C'||bases[i]=='c';
                int extra=Math.Max(3,(int)Math.Ceiling(cap*.27));
                int width=Math.Max(r.width,(int)Math.Ceiling(cap*.42)),height=r.height+extra;
                int left=(width-r.width)/2;
                if(x+width+p>=w){x=p+1;y+=row+2*p+2;row=0;}
                if(y+height+p>=h || x+width+p>=w) break;
                int bottom=below?extra:0;
                for(int j=-p;j<height+p;j++) for(int k=-p;k<width+p;k++) {
                    int u=k-left,v=j-bottom,sx=r.x+u,sy=r.y+v;
                    int a=0;
                    if(u>=-p && u<r.width+p && v>=-p && v<r.height+p && sx>=0 && sy>=0 && sx<w && sy<h)
                        a=src[sy*w+sx].a;
                    // Remove the old dot before drawing the acute on lowercase i.
                    if(bases[i]=='i' && f.HasCharacter('x')) {
                        int stem=f.characterLookupTable['x'].glyph.glyphRect.height;
                        if(stem<r.height) a=Math.Min(a,Alpha(stem-v-.5,p));
                    }
                    double dy=below?extra-j-.5:j+.5-r.height;
                    if(bases[i]=='i' && f.HasCharacter('x')) dy=j+.5-f.characterLookupTable['x'].glyph.glyphRect.height;
                    double dx=k+.5-width*.5;
                    if(dy>=-p) a=Math.Max(a,Alpha(Mark(i%13,dx/cap,dy/cap)*cap,p));
                    dst[(y+j)*w+x+k]=(byte)a;
                }
                var metrics=new GlyphMetrics(m.width+width-r.width,m.height+extra,m.horizontalBearingX-left,
                    m.horizontalBearingY+(below?0:extra),m.horizontalAdvance);
                var glyph=new Glyph(0x100000u+letters[i],metrics,new GlyphRect(x,y,width,height),g.scale,index);
                added.Add(new TMP_Character(letters[i],f,glyph));
                x+=width+2*p+2; row=Math.Max(row,height);
            }
            if(added.Count==0) return;
            var tex=new Texture2D(w,h,TextureFormat.Alpha8,false);
            tex.name=f.name+" PT-BR"; tex.filterMode=source.filterMode;
            tex.LoadRawTextureData(dst); tex.Apply(false,true);
            var pages=f.atlasTextures; Array.Resize(ref pages,index+1); pages[index]=tex; f.atlasTextures=pages;
            foreach(var c in added) {
                f.glyphTable.Add(c.glyph); f.characterTable.Add(c);
                f.characterLookupTable[c.unicode]=c;
            }
            Debug.Log("[PT-BR] "+f.name+" +"+added.Count);
        } catch(Exception ex) { Debug.LogWarning("[PT-BR] "+f.name+" "+ex.Message); }
    }
    static void Alias(TMP_FontAsset f,char letter,TMP_Character original) {
        if(f.characterLookupTable.ContainsKey(letter)) return;
        var alias=new TMP_Character(letter,f,original.glyph);
        alias.scale=original.scale;
        f.characterTable.Add(alias);
        f.characterLookupTable.Add(letter,alias);
    }
    static Color32[] Read(Texture2D t) {
        if(t.isReadable) return t.GetPixels32();
        var old=RenderTexture.active;
        var rt=RenderTexture.GetTemporary(t.width,t.height,0,RenderTextureFormat.ARGB32);
        Texture2D copy=null;
        try {
            Graphics.Blit(t,rt); RenderTexture.active=rt;
            copy=new Texture2D(t.width,t.height,TextureFormat.RGBA32,false);
            copy.ReadPixels(new Rect(0,0,t.width,t.height),0,0,false);
            return copy.GetPixels32();
        } finally { RenderTexture.active=old; RenderTexture.ReleaseTemporary(rt); if(copy) UnityEngine.Object.Destroy(copy); }
    }
    static int Alpha(double d,int p) {
        return p==0?(d>=0?255:0):Math.Max(0,Math.Min(255,(int)(128+127*d/(p+1))));
    }
    static double Stroke(double x,double y,double a,double b,double c,double d) {
        x-=a;y-=b;c-=a;d-=b;
        double t=Math.Max(0,Math.Min(1,(x*c+y*d)/(c*c+d*d)));
        x-=t*c;y-=t*d;return Math.Sqrt(x*x+y*y);
    }
    static double Mark(int kind,double x,double y) {
        switch(kind) {
        case 2: case 5: case 8: return .042-Stroke(Math.Abs(x),y,0,.207,.115,.104);
        case 3: case 9:
            return .041-Math.Min(Stroke(x,y,-.134,.12,-.075,.18),
                Math.Min(Stroke(x,y,-.075,.18,.075,.119),Stroke(x,y,.075,.119,.134,.179)));
        case 11: x=Math.Abs(x)-.099;y-=.145;return .059-Math.Sqrt(x*x+y*y);
        case 12: return .038-Math.Min(Stroke(x,y,0,-.03,-.025,.075),
            Math.Min(Stroke(x,y,-.025,.075,.062,.107),Stroke(x,y,.062,.107,-.032,.217)));
        default: return .044-Stroke(kind==1?-x:x,y,-.048,.105,.071,.218);
        }
    }
}
