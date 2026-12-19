using BepInEx;
using HarmonyLib;
using Newtonsoft.Json;
using System;
using System.IO;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[BepInPlugin("ascenso.whiteknuckle", "PLUGIN_NAME_____________________________________________________________________", "0.9.4")]
public partial class Ascenso : BaseUnityPlugin {
    static Dictionary<string,string> translations;
    static DynamicText counters;
    static readonly Dictionary<string,string> labels = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    static readonly HashSet<string> localized = new HashSet<string>();

    static HashSet<string> known = new HashSet<string>();
    static HashSet<string> pending = new HashSet<string>();
    static bool capture;
    string directory;
    static BepInEx.Configuration.ConfigEntry<bool> preserveSubtitleTiming;


    void Awake() {
        directory = Path.GetDirectoryName(Info.Location);
#if ASCENSO_TEST
        toolkitOnly=File.Exists(Path.Combine(directory,"ascenso.toolkit"));
        if(toolkitOnly) {
            File.Delete(Path.Combine(directory,LiveWatcher.QuitFile));
            StartToolkit(new Harmony("ascenso.toolkit"));
            return;
        }
#endif
        preserveSubtitleTiming=Config.Bind("Subtitles","PreserveOriginalTiming",true,
            "Keep each translated subtitle segment on screen for its original duration.");
        Accents.FontPath=Path.Combine(directory,"fonts.json");
        capture = Config.Bind("Editor","Capture",false,"Record unknown UI strings locally for translation").Value;
#if ASCENSO_TEST
        try {
            File.Delete(Path.Combine(directory,LiveWatcher.QuitFile));
            File.Delete(Path.Combine(directory,"diagnostics.jsonl"));
            File.Delete(Path.Combine(directory,"layout.jsonl"));
            File.Delete(Path.Combine(directory,"font-usage.jsonl"));
            watcher=new LiveWatcher(directory);
        } catch(Exception e) { Logger.LogWarning("Live unavailable: "+e.Message); }
#endif
        LoadTranslations();
        if(capture) InvokeRepeating("Flush",5f,5f);
        var harmony = new Harmony("ascenso.whiteknuckle");
#if ASCENSO_TEST
        try { StartToolkit(harmony); } catch(Exception e) { Logger.LogWarning("Toolkit: "+e.Message); }
#endif
        // Resolve the complete line while timing, random options and speaker context are intact.
        HookSpeech(harmony,"UT_TextScrawl","ShowText",1,"BeforeScrawl",false);
        HookSpeech(harmony,"CL_UIManager","SubtitleCreate",2,"BeforeTimedSubtitle",false);
        HookSpeech(harmony,"HUD_CustomElement_PsychicCommunication","PlaySubtitle",1,"BeforeSpeech",false);
        HookSpeech(harmony,"CL_LocalizationManager","GetLocalization",2,"MotherLine",true);
        try { Voices.Start(directory,harmony); } catch(Exception e) { Logger.LogWarning("Voice: "+e.Message); }
        try { TranslatedImages.Start(directory,harmony); } catch(Exception e) { Logger.LogWarning("Images: "+e.Message); }
        foreach (var type in new [] { typeof(TMP_Text),typeof(Text) }) {
            harmony.Patch(AccessTools.PropertySetter(type,"text"),prefix:new HarmonyMethod(typeof(Ascenso),"Replace"));
        }
        // TMP implements activation on its concrete renderers. Tab panels start inactive.
        foreach(var type in new [] { typeof(TextMeshProUGUI),typeof(TextMeshPro),typeof(Text) }) {
            var enable = AccessTools.Method(type,"OnEnable");
            if (enable != null && enable.DeclaringType == type)
                harmony.Patch(enable,postfix:new HarmonyMethod(typeof(Ascenso),"Refresh"));
        }
        UnityEngine.SceneManagement.SceneManager.sceneLoaded += (scene,mode) => ApplyScene();
        ApplyScene();
        Logger.LogInfo(Info.Metadata.Name + ": " + translations.Count + " entries");
    }

#if ASCENSO_TEST
    LiveWatcher watcher;
    float due;
    int attempts;
    static bool applying, originalPreview;
    class Display { public string source, rendered; }
    static readonly System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display> originals =
        new System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display>();
#endif
    void HookSpeech(Harmony harmony,string typeName,string method,int count,string patch,bool after) {
        try {
            var type=AccessTools.TypeByName(typeName);
            var args=new Type[count];
            for(int i=0;i<count;i++)args[i]=typeof(string);
            var target=type==null?null:AccessTools.Method(type,method,args);
            if(target==null)throw new MissingMethodException(typeName,method);
            var hook=new HarmonyMethod(typeof(Ascenso),patch);
            if(after)harmony.Patch(target,postfix:hook);
            else harmony.Patch(target,prefix:hook);
        } catch(Exception e) { Logger.LogWarning("Speech hook "+typeName+"."+method+": "+e.Message); }
    }

    static void BeforeScrawl(ref string __0) {
        string original=__0;
        BeforeSpeech(ref __0);
        if(original!=__0 || string.IsNullOrEmpty(original))return;
        const string prefix="<color=red>", suffix="</color>";
        if(!original.StartsWith(prefix,StringComparison.Ordinal) ||
           !original.EndsWith(suffix,StringComparison.Ordinal) || original.Length<=prefix.Length+suffix.Length)return;
        string line=original.Substring(prefix.Length,original.Length-prefix.Length-suffix.Length);
        if(translations.TryGetValue(line,out var translated))
            __0=prefix+translated+suffix;
    }

    static void BeforeTimedSubtitle(ref string __0) {
        string original=__0;
        BeforeSpeech(ref __0);
        if(original!=__0 && preserveSubtitleTiming.Value)
            __0=SubtitleTiming.MatchOriginal(original,__0);
    }

    static void BeforeSpeech(ref string __0) {
        string translated;
        if(!string.IsNullOrEmpty(__0) && translations.TryGetValue(__0,out translated))
            __0=translated;
    }

    // {lang:mother:...} resolves inside ProcessText, after PlaySubtitle has started.
    static void MotherLine(string __0,ref string __result) {
        if(string.Equals(__0,"mother",StringComparison.OrdinalIgnoreCase))
            BeforeSpeech(ref __result);
    }

    void LoadTranslations() {
        var path=Path.Combine(directory,"translations.json");

        var map=JsonConvert.DeserializeObject<Dictionary<string,string>>(File.ReadAllText(path));
        if(map==null || map.ContainsValue(null)) throw new InvalidDataException("Invalid translations");
#if ASCENSO_TEST
        originalPreview=localLanguage ?? File.Exists(Path.Combine(directory,LiveWatcher.OriginalFile));
        if(originalPreview) map.Clear();
#endif
        var next=new DynamicText(map);
        translations=map; counters=next;
        labels.Clear(); localized.Clear();

        foreach(var pair in translations) {
            string key=pair.Key.Trim();
            if(key.Length==0 || key.Length>80 || key.IndexOfAny(new[]{'\n','<','{'})>=0) continue;
            string previous;
            if(labels.TryGetValue(key,out previous) && !String.Equals(previous,pair.Value,StringComparison.OrdinalIgnoreCase))
                labels[key]=null;
            else labels[key]=pair.Value;
            localized.Add(pair.Value);
            localized.Add(pair.Value.ToUpperInvariant());
        }

    }
#if ASCENSO_TEST
    static void Replace(Component __instance, ref string __0) {
        if(applying) return;
        var source=__0;
        Translate(ref __0);
        Remember(__instance,source,__0);
    }
    static void Remember(Component component,string source,string rendered) {
        if(dirty.Count<3000) dirty.Add(component);
        Display old;
        if(originals.TryGetValue(component,out old) && old.rendered==source && rendered==source) return;
        originals.Remove(component);
        if(source!=rendered) {
            originals.Add(component,new Display {source=source, rendered=rendered});

        }
    }
#else
    static void Replace(ref string __0) { Translate(ref __0); }
#endif
    static void Translate(ref string __0) {
        if (string.IsNullOrWhiteSpace(__0) || __0.TrimStart().StartsWith("private void Update(",StringComparison.Ordinal)) return;
        string value;
        if (translations.TryGetValue(__0,out value) || counters.TryTranslate(__0,out value)) __0=value;
        else if (__0.Length<=84 && labels.TryGetValue(__0.Trim(),out value) && value!=null)
            __0=__0==__0.ToUpperInvariant()?value.ToUpperInvariant():value;
#if ASCENSO_TEST
        else if (originalPreview) return;
#endif
        else if (capture && known.Count<30000 && known.Add(__0)) pending.Add(__0);
    }

    static readonly Lazy<Type> perkCardType = new Lazy<Type>(() => AccessTools.TypeByName("App_PerkPage_Card"));
    static readonly Lazy<System.Reflection.FieldInfo> perkCardTitle = new Lazy<System.Reflection.FieldInfo>(() =>
        perkCardType.Value == null ? null : AccessTools.Field(perkCardType.Value,"titleText"));

    static bool IsPerkCardTitle(TMP_Text text) {
        if(!text || perkCardTitle.Value==null)return false;
        var card=text.GetComponentInParent(perkCardType.Value,true);
        return card && ReferenceEquals(perkCardTitle.Value.GetValue(card),text);
    }

    static void Refresh(Component __instance) {
        var tmp = __instance as TMP_Text;
        if (tmp != null) Accents.Ensure(tmp.font);
        var legacy = __instance as Text;
        string before = tmp != null ? tmp.text : legacy != null ? legacy.text : null;
        string source=before;
#if ASCENSO_TEST
        Display old;
        source=originals.TryGetValue(__instance,out old) && old.rendered==before ? old.source : before;
#endif
        string after=source;
        Translate(ref after);
#if ASCENSO_TEST
        Remember(__instance,source,after);
#endif
        // The tutorial sign uses world-space TMP and has room for one line.
        if(tmp is TextMeshPro && string.Equals(source?.Trim(),"RESTART",StringComparison.OrdinalIgnoreCase)
            && source!=after && tmp.fontSize>0) {
            tmp.enableWordWrapping=false;
            if(!tmp.enableAutoSizing) {
                tmp.fontSizeMax=tmp.fontSize;
                tmp.fontSizeMin=tmp.fontSize*0.6f;
                tmp.enableAutoSizing=true;
            }
        }
        if (after!=null && localized.Contains(after) && after.Length<=80 && after.IndexOfAny(new[]{'\n','<'})<0) {
            var ui=tmp as TextMeshProUGUI;
            if(ui!=null && !ui.enableAutoSizing && ui.fontSize>0 && !IsPerkCardTitle(ui)) {
                ui.fontSizeMax=ui.fontSize;
                ui.fontSizeMin=ui.fontSize*0.70f;
                ui.enableWordWrapping=false;
                ui.enableAutoSizing=true;
            } else if(legacy!=null && !legacy.resizeTextForBestFit && legacy.fontSize>0) {
                legacy.resizeTextMaxSize=legacy.fontSize;
                legacy.resizeTextMinSize=Math.Max(1,(int)(legacy.fontSize*0.7f));
                legacy.resizeTextForBestFit=true;
            }
        }
        if (before == after) return;
#if ASCENSO_TEST
        applying=true;
        try { if (tmp != null) tmp.text = after; else legacy.text = after; }
        finally { applying=false; }
#else
        if (tmp != null) tmp.text = after; else legacy.text = after;
#endif
    }

    static void ApplyScene() {
        foreach (var text in UnityEngine.Object.FindObjectsOfType<TMP_Text>(true)) Refresh(text);
        foreach (var text in UnityEngine.Object.FindObjectsOfType<Text>(true)) Refresh(text);
    }

#if ASCENSO_TEST
    // Delay measurement until Unity has finished layout and auto-sizing.
    static readonly HashSet<Component> dirty=new HashSet<Component>();
    readonly HashSet<string> reported=new HashSet<string>();
    readonly HashSet<string> fontUses=new HashSet<string>();
    static readonly System.Text.RegularExpressions.Regex numbers=new System.Text.RegularExpressions.Regex(@"[+−-]?[0-9]+(?:[.,:][0-9]+)*");
    static string Digest(string text) {
        using(var hash=System.Security.Cryptography.SHA256.Create())
            return Convert.ToBase64String(hash.ComputeHash(System.Text.Encoding.UTF8.GetBytes(text)));
    }
    readonly HashSet<string> misses=new HashSet<string>();
    float measureAt;
    void Measure() {
        if(dirty.Count==0 || Time.realtimeSinceStartup<measureAt)return;
        measureAt=Time.realtimeSinceStartup+0.75f;
        var batch=new List<Component>(dirty);
        var rows=new List<string>();
        var usage=new List<string>();
        var missing=new List<string>();
        for(int i=0;i<batch.Count && i<100;i++) {
            var item=batch[i];dirty.Remove(item);
            Display d;
            if(!item || !item.gameObject.activeInHierarchy)continue;
            originals.TryGetValue(item,out d);
            var tmp=item as TMP_Text;
            var ui=item as Text;
            if(!tmp && !ui)continue;
            var rect=(tmp?tmp.rectTransform:ui.rectTransform).rect;
            if(rect.width<=0 || rect.height<=0)continue;
            if(tmp && tmp.enabled && tmp.font && fontUses.Count<10000) {
                string source=d!=null && tmp.text==d.rendered?d.source:tmp.text;
                if(!String.IsNullOrWhiteSpace(source) && source.Length<=16384 && Array.Exists(source.ToCharArray(),Char.IsLetter)){
                    string text=source.Replace("\r\n","\n").Trim();
                    string shape=numbers.Replace(text,"#");
                    var info=JsonConvert.SerializeObject(new {hash=Digest(text),pattern=Digest(shape),name=tmp.font.name,size=Math.Round(tmp.fontSize,2),width=(int)Math.Round(rect.width),height=(int)Math.Round(rect.height)});
                    if(fontUses.Add(info))usage.Add(info);
                }
            }
            if(d==null) {
                string visible=tmp?tmp.text:ui.text;
                if((tmp?tmp.enabled:ui.enabled) && misses.Count<2500 && !String.IsNullOrWhiteSpace(visible)
                   && visible.Length<=2048 && !localized.Contains(visible) && !visible.Contains("private void ")
                   && Array.Exists(visible.ToCharArray(),Char.IsLetter) && misses.Add(numbers.Replace(visible,"#")))
                    missing.Add(JsonConvert.SerializeObject(visible));
                continue;
            }
            bool overflow;
            if(tmp) {
                if(!tmp.enabled || tmp.text!=d.rendered)continue;
                overflow=tmp.isTextOverflowing || tmp.isTextTruncated ||
                    (!tmp.enableWordWrapping && tmp.preferredWidth>rect.width+2) ||
                    tmp.preferredHeight>rect.height+2;
            } else {
                if(!ui.enabled || ui.text!=d.rendered)continue;
                overflow=ui.preferredHeight>rect.height+2 ||
                    (ui.horizontalOverflow==HorizontalWrapMode.Overflow && ui.preferredWidth>rect.width+2);
            }
            if(!overflow || reported.Count>=1500 || !reported.Add(d.source+"\n"+d.rendered))continue;
            rows.Add(JsonConvert.SerializeObject(new {source=d.source,target=d.rendered,width=(int)rect.width,height=(int)rect.height,element=item.name}));
        }
        if(missing.Count>0)File.AppendAllLines(Path.Combine(directory,"diagnostics.jsonl"),missing);
        if(usage.Count>0)File.AppendAllLines(Path.Combine(directory,"font-usage.jsonl"),usage);
        if(rows.Count>0)File.AppendAllLines(Path.Combine(directory,"layout.jsonl"),rows);
    }
    void Update() {
        try { ToolkitUpdate(); } catch(Exception e) { ToolError(e); }
        if(toolkitOnly) {
            string quit=Path.Combine(directory,LiveWatcher.QuitFile);
            if(File.Exists(quit)) {
                try { File.Delete(quit); Application.Quit(); }
                catch(IOException e) { Logger.LogWarning(e.Message); }
            }
            return;
        }
        try { Measure(); } catch(Exception e) {dirty.Clear(); Logger.LogWarning(e.Message);}
        if(watcher==null) return;
        bool lost=watcher.TakeError();
        if(lost || watcher.TakeQuit()) {
            try {
                string path=Path.Combine(directory,LiveWatcher.QuitFile);
                if(File.Exists(path)) {
                    File.Delete(path);
                    Application.Quit();
                    return;
                }
            } catch(IOException e) { Logger.LogWarning(e.Message); }
        }
        if(lost || watcher.TakeReload()) {
            due=Time.realtimeSinceStartup+0.1f;
            attempts=4;
        }
        if(attempts==0 || Time.realtimeSinceStartup<due) return;
        try {
            localLanguage=null;
            LoadTranslations();
            attempts=0;
            ApplyScene();
        } catch(Exception e) {
            if(attempts>0) attempts--;
            if(attempts==0) Logger.LogWarning("Live: "+e.Message);
            else due=Time.realtimeSinceStartup+0.25f;
        }
    }
    void OnDestroy() {
        StopToolkit();
        if(watcher!=null) watcher.Dispose();
        watcher=null;
    }
#endif
    void OnApplicationQuit() { Flush(); }
    void Flush() {
        if (pending.Count==0) return;
        try {
            using (var file=new StreamWriter(Path.Combine(directory,"capture.jsonl"),true))
                foreach (var s in pending) file.WriteLine(JsonConvert.SerializeObject(s));
            pending.Clear();
        } catch (IOException ex) { Logger.LogWarning(ex.Message); }
    }
}

// Only replace in-memory game assets. No writes to the game's original PNGs.
static class TranslatedImages {
    static readonly Dictionary<string,byte[]> cards = new Dictionary<string,byte[]>(StringComparer.OrdinalIgnoreCase);
    static readonly Dictionary<string,byte[]> textures = new Dictionary<string,byte[]>();
    static readonly HashSet<int> applied = new HashSet<int>();
    static int Int32BE(byte[] b,int i) {
        return (b[i]<<24)|(b[i+1]<<16)|(b[i+2]<<8)|b[i+3];
    }
    internal static void Start(string directory,Harmony harmony) {
        string path=Path.Combine(directory,"images.json");
        if(!File.Exists(path)) return;
        var pack=JsonConvert.DeserializeObject<Dictionary<string,byte[]>>(File.ReadAllText(path));
        foreach(var pair in pack) {
            var bytes=pair.Value;
            if(bytes==null || bytes.Length<33 || BitConverter.ToString(bytes,0,8)!="89-50-4E-47-0D-0A-1A-0A") continue;
            var parts=pair.Key.Split(new[]{':'},3);
            if(parts.Length==3) {
                var id=TextureKey(parts[2],Int32BE(bytes,16),Int32BE(bytes,20));
                textures[id]=bytes;
            }
            else if(pair.Key.StartsWith("Mods/") || pair.Key.StartsWith("StreamingAssets/"))
                cards[pair.Key]=bytes;
        }
        if(textures.Count>0) {
            UnityEngine.SceneManagement.SceneManager.sceneLoaded += (scene,mode) => Refresh();
            Refresh();
        }
        if(cards.Count>0) {
            var read=AccessTools.Method("ShipmatesIO:ReadAllBytes",new[]{typeof(string)});
            if(read!=null && read.ReturnType==typeof(byte[]))
                harmony.Patch(read,postfix:new HarmonyMethod(typeof(TranslatedImages),"Card"));
        }
    }
    static string TextureKey(string name,int width,int height) {
        return width+"x"+height+":"+name;
    }
    static void Card(string __0,ref byte[] __result) {
        if(__0==null) return;
        string path=__0.Replace('\\','/');
        int start=path.LastIndexOf("Mods/",StringComparison.OrdinalIgnoreCase);
        if(start<0) start=path.LastIndexOf("StreamingAssets/",StringComparison.OrdinalIgnoreCase);
        byte[] png;
        if(start>=0 && cards.TryGetValue(path.Substring(start),out png)) __result=png;
    }
    static void Refresh() {
        foreach(var tex in Resources.FindObjectsOfTypeAll<Texture2D>()) {
            byte[] png;
            if(applied.Contains(tex.GetInstanceID()) ||
                !textures.TryGetValue(TextureKey(tex.name,tex.width,tex.height),out png)) continue;
            try {
                if(ImageConversion.LoadImage(tex,png)) applied.Add(tex.GetInstanceID());
                else Debug.LogWarning("PNG unsupported: "+tex.name);
            } catch(Exception e) { Debug.LogWarning(tex.name+": "+e.Message); }
        }
    }
}
