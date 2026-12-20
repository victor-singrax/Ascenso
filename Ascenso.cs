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
    static readonly Dictionary<string,string> trimmedPaperSources=new Dictionary<string,string>(StringComparer.Ordinal);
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
        InitVariants();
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
        try {
            var noteType=paperNoteType.Value;
            var initialize=noteType==null?null:AccessTools.DeclaredMethod(noteType,"Initialize");
            if(initialize!=null)
                harmony.Patch(initialize,prefix:new HarmonyMethod(typeof(Ascenso),"RegisterPaperText"));
        } catch(Exception e) { Logger.LogWarning("Paper notes: "+e.Message); }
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
    static bool originalPreview;
#endif
    static bool applying;
    class Display { public string source, rendered; }
    static readonly System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display> originals =
        new System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display>();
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

    sealed class Choice {
        public string id, label, icon;
        public Dictionary<string,string> changes;
        public string[] remove;
        public Sprite sprite;
    }
    sealed class VariantPack {
        public string language, preferred, editor;
        public Choice[] choices;
    }
    VariantPack variants;
    int selectedVariant;
    BepInEx.Configuration.ConfigEntry<string> savedVariant;
    Coroutine variantNotice;
#if ASCENSO_TEST
    Action redrawVariant;
#endif

    void InitVariants() {
        string path=Path.Combine(directory,"variants.json");
        if(!File.Exists(path))return;
        try {
            var pack=JsonConvert.DeserializeObject<VariantPack>(File.ReadAllText(path));
            if(pack==null || pack.choices==null || pack.choices.Length<2)return;
            var ids=new HashSet<string>();
            var previous=variants;
            foreach(var c in pack.choices) {
                if(c==null || string.IsNullOrWhiteSpace(c.id) || !ids.Add(c.id) ||
                    string.IsNullOrWhiteSpace(c.label) || c.changes==null || c.changes.ContainsValue(null)
                    || c.remove==null || Array.Exists(c.remove,k=>k==null))throw new InvalidDataException("Invalid choice");
                var old=previous==null?null:Array.Find(previous.choices,item=>item.id==c.id);
                if(old!=null && old.icon==c.icon) c.sprite=old.sprite;
                else if(!string.IsNullOrEmpty(c.icon)) {
                    try { c.sprite=MenuBranding.Load(Convert.FromBase64String(c.icon)); }
                    catch(Exception e) { Logger.LogWarning("Variant icon: "+e.Message); }
                }
            }
            savedVariant=Config.Bind("Variants", "Selected_"+Uri.EscapeDataString(Info.Metadata.Name).Replace("%","_"),
                "", "Last selected variant. Empty uses the mod default.");
            string selection=savedVariant.Value;
            if(previous!=null)selection=previous.editor!=pack.editor?pack.editor:previous.choices[selectedVariant].id;
            selectedVariant=Array.FindIndex(pack.choices,c=>c.id==selection);
            if(selectedVariant<0) selectedVariant=Math.Max(0,Array.FindIndex(pack.choices,c=>c.id==pack.preferred));
            variants=pack;
            MenuBranding.AddVariant=AddVariant;
        } catch(Exception e) {Logger.LogWarning("Variants: "+e.Message);}
    }

    static TextMeshProUGUI VariantText(RectTransform parent,string name,float size,TMP_FontAsset font) {
        var obj=new GameObject(name,typeof(RectTransform));
        obj.transform.SetParent(parent,false);
        var t=obj.AddComponent<TextMeshProUGUI>();
        if(font)t.font=font;
        t.fontSize=t.fontSizeMax=size;
        t.fontSizeMin=size*.52f;
        t.enableAutoSizing=true;
        t.enableWordWrapping=false;
        t.richText=false;
        t.raycastTarget=false;
        t.alignment=TextAlignmentOptions.Center;
        return t;
    }

    void AddVariant(RectTransform anchor,float offset) {
        float h=Math.Max(32,Math.Abs(anchor.rect.height));
        // Reuse the support menu artwork without copying its actions or animators.
        var sample=anchor.parent.Find("Update Info") ?? anchor.parent.Find("Credits");
        var frame=sample?sample.GetComponent<Image>():null;
        var caption=sample?sample.GetComponentInChildren<TMP_Text>(true):null;
        var font=caption?caption.font:null;
        var obj=new GameObject("Ascenso variant",typeof(RectTransform),typeof(Image),typeof(Button));
        var rect=(RectTransform)obj.transform;
        rect.SetParent(anchor,false);
        rect.anchorMin=rect.anchorMax=new Vector2(0,.5f);
        rect.pivot=new Vector2(1,.5f);
        rect.anchoredPosition=new Vector2(-offset*h,0);
        rect.sizeDelta=new Vector2(3.65f*h,1.08f*h);
        var bg=obj.GetComponent<Image>();
        if(frame && frame.sprite) {
            bg.sprite=frame.sprite;
            bg.type=frame.type;
            bg.pixelsPerUnitMultiplier=frame.pixelsPerUnitMultiplier*.76f;
        } else bg.color=new Color(.16f,.16f,.16f,.85f);
        var button=obj.GetComponent<Button>();
        var label=VariantText(rect,"Variant name",h*.58f,font);
        button.targetGraphic=bg;
        var colors=button.colors;
        colors.normalColor=new Color(.54f,.54f,.54f,.85f);
        colors.highlightedColor=new Color(1,.18f,.16f);
        colors.selectedColor=colors.highlightedColor;
        colors.pressedColor=new Color(.66f,.05f,.04f);
        colors.fadeDuration=.12f;
        button.colors=colors;
        label.color=new Color(.85f,.85f,.85f);
        var icon=new GameObject("Variant icon",typeof(RectTransform),typeof(Image)).GetComponent<Image>();
        icon.rectTransform.SetParent(rect,false);
        icon.rectTransform.anchorMin=icon.rectTransform.anchorMax=new Vector2(1,.5f);
        icon.rectTransform.anchoredPosition=new Vector2(-.67f*h,0);
        icon.rectTransform.sizeDelta=Vector2.one*(h*.55f);
        icon.preserveAspect=true;
        icon.raycastTarget=false;
        var hint=VariantText(rect,"Variant status",h*.45f,font);
        hint.rectTransform.anchorMin=hint.rectTransform.anchorMax=Vector2.up;
        hint.rectTransform.pivot=Vector2.zero;
        hint.rectTransform.anchoredPosition=Vector2.zero;
        hint.rectTransform.sizeDelta=new Vector2(7.1f*h,.9f*h);
        hint.gameObject.SetActive(false);
        bool pt=(variants.language??"").StartsWith("pt",StringComparison.OrdinalIgnoreCase);
        Action draw=()=>{
            var choice=variants.choices[selectedVariant];
            label.text=choice.label;
            icon.sprite=choice.sprite;
            icon.enabled=choice.sprite!=null;
            label.rectTransform.anchorMin=Vector2.zero;
            label.rectTransform.anchorMax=Vector2.one;
            label.rectTransform.offsetMin=new Vector2(h*.28f,0);
            label.rectTransform.offsetMax=new Vector2(-h*(icon.enabled ? 1.02f : .28f),0);
        };
#if ASCENSO_TEST
        redrawVariant=()=>{if(label)draw();};
#endif
        draw();
        button.onClick.AddListener(()=>{
            int old=selectedVariant;
            selectedVariant=(old+1)%variants.choices.Length;
            try {
                LoadTranslations();
                ApplyScene();
                draw();
                savedVariant.Value=variants.choices[selectedVariant].id;
                hint.gameObject.SetActive(false);
                return;
            } catch(Exception e) {
                selectedVariant=old;
                Logger.LogWarning("Variant: "+e);
                hint.text=pt?"Erro ao trocar variante.":"Could not switch variant.";
                try {LoadTranslations();ApplyScene();draw();}catch(Exception rollback){Logger.LogWarning(rollback);}
            }
            if(variantNotice!=null)StopCoroutine(variantNotice);
            variantNotice=StartCoroutine(ShowVariantNotice(hint));
        });
    }

    System.Collections.IEnumerator ShowVariantNotice(TMP_Text hint) {
        hint.gameObject.SetActive(true);
        yield return new WaitForSecondsRealtime(5);
        if(hint)hint.gameObject.SetActive(false);
        variantNotice=null;
    }

    void LoadTranslations() {
        var path=Path.Combine(directory,"translations.json");

        var map=JsonConvert.DeserializeObject<Dictionary<string,string>>(File.ReadAllText(path));
        if(map==null || map.ContainsValue(null)) throw new InvalidDataException("Invalid translations");
        if(variants!=null) {
            var choice=variants.choices[selectedVariant];
            foreach(var key in choice.remove)map.Remove(key);
            foreach(var entry in choice.changes)map[entry.Key]=entry.Value;
        }
#if ASCENSO_TEST
        originalPreview=localLanguage ?? File.Exists(Path.Combine(directory,LiveWatcher.OriginalFile));
        if(originalPreview) map.Clear();
#endif
        var next=new DynamicText(map);
        translations=map; counters=next;
        trimmedPaperSources.Clear();
        foreach(var pair in map) {
            string key=pair.Key.TrimStart();
            if(key.Length==0 || key==pair.Key)continue;
            string value=pair.Value.TrimStart();
            if(trimmedPaperSources.TryGetValue(key,out var previous) && previous!=value)
                trimmedPaperSources[key]=null;
            else trimmedPaperSources[key]=value;
        }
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
    static void Replace(Component __instance, ref string __0) {
        if(applying) return;
#if !ASCENSO_TEST
        if(MenuBranding.AddVariant==null) {TranslateDisplay(__instance,ref __0);return;}
#endif
        var source=__0;
        TranslateDisplay(__instance, ref __0);
        Remember(__instance,source,__0);
    }
    static void Remember(Component component,string source,string rendered) {
#if ASCENSO_TEST
        if(dirty.Count<3000) dirty.Add(component);
#else
        if(MenuBranding.AddVariant==null)return;
#endif
        Display old;
        if(originals.TryGetValue(component,out old) && old.rendered==source && rendered==source) return;
        originals.Remove(component);
        if(source!=rendered) {
            originals.Add(component,new Display {source=source, rendered=rendered});

        }
    }

    static readonly Lazy<Type> paperNoteType = new Lazy<Type>(() => AccessTools.TypeByName("HandItem_Note"));

    static readonly System.Runtime.CompilerServices.ConditionalWeakTable<Component,object> paperTexts =
        new System.Runtime.CompilerServices.ConditionalWeakTable<Component,object>();

    static void RegisterPaperText(TextMeshPro ___text) {
        if(___text)paperTexts.GetOrCreateValue(___text);
    }

    static void TranslateDisplay(Component component, ref string text) {
        if (IsMenuPlaceholder(component,text)) return;
        string original=text;
        Translate(ref text);
        if (!string.IsNullOrEmpty(text) && component is TextMeshProUGUI label && label &&
            (text!=original || label.name=="Mode Text" || label.name=="Score Title")) {
            FitScoreScreen(label,original,ref text);
            if(text!=original)FitCampaignStat(label);
        }
        if(string.IsNullOrEmpty(text) || !component)return;
        if(text==original && !trimmedPaperSources.ContainsKey(original))return;
        if(text!=original && !char.IsWhiteSpace(text[0]))return;
        var type=paperNoteType.Value;
        if(!paperTexts.TryGetValue(component,out _) && (type==null || !component.GetComponentInParent(type,true)))return;
        if(text!=original)text=text.TrimStart();
        else if(trimmedPaperSources.TryGetValue(original,out var translated) && translated!=null)
            text=translated;
    }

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

    // The mode selector reuses death-screen labels. Leave their initial
    // values alone, including during TMP activation and animator writes.
    static bool IsMenuPlaceholder(Component component,string value) {
        if (string.IsNullOrEmpty(value) || value.IndexOf("YOU DIED",StringComparison.OrdinalIgnoreCase)<0
            || !component) return false;
        var node=component.transform;
        if (node.parent && node.parent.name=="Modifier List") node=node.parent;
        var titles=node.parent;
        return titles && titles.name=="Overview Titles" && titles.parent && titles.parent.name=="Pages"
            && titles.parent.parent && titles.parent.parent.name.StartsWith("Gamemode_Panel_",StringComparison.Ordinal);
    }

    // The score screen shares button captions with unrelated menus.
    static void FitScoreScreen(TextMeshProUGUI label, string source, ref string value) {
        var parent=label.transform.parent;
        if(!parent)return;
        bool mode=parent.name=="Best Stats" && label.name=="Mode Text";
        bool title=parent.name=="Best Stats" && label.name=="Best Stats Title";
        bool top=parent.name=="Top Score" && parent.parent && parent.parent.name=="Best Stats";
        bool button=(parent.name=="Settings" || parent.name=="Main Menu") &&
            parent.parent && parent.parent.name=="Game Buttons";
        bool score=label.name=="Score Title" && parent.name=="Outline" &&
            parent.parent && parent.parent.name=="Score Button";
        bool detailTime=(label.name.EndsWith("-best-time",StringComparison.Ordinal) ||
            label.name.EndsWith("-game-time",StringComparison.Ordinal) ||
            label.name.EndsWith(":game-time",StringComparison.Ordinal) ||
            label.name.EndsWith(":best-time",StringComparison.Ordinal)) &&
            parent.parent && parent.parent.name=="SCORE GRID";
        if(!mode && !title && !top && !button && !score && !detailTime)return;
        var root=parent;
        while(root && root.name!="Score Screen Root")root=root.parent;
        if(!root)return;

        if(mode && value==source && source.TrimStart().StartsWith("Mode:",StringComparison.OrdinalIgnoreCase)) {
            // UI_GamemodeText concatenates its serialized prefix directly with the mode.
            var name=source.Substring(source.IndexOf(':')+1).Trim();
            string translated;
            if(labels.TryGetValue("Mode: "+name,out translated) && translated!=null)
                value=translated;
            else if(labels.TryGetValue("Mode: CAMPAIGN",out var campaign) && campaign!=null &&
                campaign.IndexOf(':')>=0 && name.Length>0) {
                Translate(ref name);
                value=campaign.Substring(0,campaign.IndexOf(':')+1)+" "+name;
            }
        }
        if(value==source && !localized.Contains(value))return;
        // The hour prefix pushes the best time into the speed column.
        // Keep the fractional seconds and any day prefix intact.
        if((detailTime || (top && label.name=="stat:best-time")) && value.Contains("H:")) {
            value=System.Text.RegularExpressions.Regex.Replace(value,
                @"H:([0-9]+) M:([0-9]+) S:([0-9]+)([.,][0-9]+)?",
                m=>m.Groups[1].Value+":"+m.Groups[2].Value.PadLeft(2,'0')+":"+
                    m.Groups[3].Value.PadLeft(2,'0')+m.Groups[4].Value);
        }
        if(mode || title) {
            var rect=label.rectTransform;
            rect.anchorMin=new Vector2(mode ? .52f : 0f,1f);
            rect.anchorMax=new Vector2(mode ? 1f : .49f,1f);
            rect.offsetMin=new Vector2(0,rect.offsetMin.y);
            rect.offsetMax=new Vector2(0,rect.offsetMax.y);
            label.alignment=TextAlignmentOptions.MidlineLeft;
        }
        float inset=button?10f:score?5f:0f;
        var margin=label.margin;
        margin.x=Math.Max(margin.x,inset);
        margin.z=Math.Max(margin.z,top?16f:inset);
        if(label.margin!=margin)label.margin=margin;
        if(!label.enableAutoSizing)label.fontSizeMax=label.fontSize;
        label.fontSizeMin=label.fontSizeMax*.5f;
        label.enableWordWrapping=false;
        label.enableAutoSizing=true;
    }

    static void FitCampaignStat(TextMeshProUGUI label) {
        var grid=label.transform.parent;
        if (!grid) return;
        bool extra=grid.name=="Scoregrid-Extra";
        if (!extra && (grid.name!="Scoregrid-Main" ||
            (label.name!="stat-highest-ascent" && label.name!="stat-average-ascent-rate"
            && label.name!="stat-game-time"))) return;
        for (var panel=grid.parent; panel; panel=panel.parent) {
            if (panel.name!="Gamemode_Panel_Base_Campaign" && panel.name!="Gamemode_Panel_Base_Campaign(Clone)") continue;
            if (label.fontSize<=0) return;
            if (!label.enableAutoSizing) label.fontSizeMax=label.fontSize;
            if (extra) {
                // Keep a gutter between columns without accumulating margin on refresh.
                var margin=label.margin;
                float gutter=label.fontSizeMax;
                if (margin.z<gutter) {
                    margin.z=gutter;
                    label.margin=margin;
                }
            }
            label.fontSizeMin=label.fontSizeMax*0.6f;
            label.enableWordWrapping=false;
            label.enableAutoSizing=true;
            return;
        }
    }

    static void Refresh(Component __instance) {
        var tmp = __instance as TMP_Text;
        if (tmp != null) Accents.Ensure(tmp.font);
        var legacy = __instance as Text;
        string before = tmp != null ? tmp.text : legacy != null ? legacy.text : null;
        string source=before;
        Display old;
        source=originals.TryGetValue(__instance,out old) && old.rendered==before ? old.source : before;
        if (IsMenuPlaceholder(__instance,source)) return;
        string after=source;
        TranslateDisplay(__instance, ref after);
        Remember(__instance,source,after);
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
        applying=true;
        try { if (tmp != null) tmp.text = after; else legacy.text = after; }
        finally { applying=false; }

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
            if(variants!=null)InitVariants();
            LoadTranslations();
            redrawVariant?.Invoke();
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
        MenuBranding.Start(pack);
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

// The layout group positions Discord after sceneLoaded. Follow it as a sibling
// so the variant and logo buttons keep independent pointer events.
sealed class BrandingPosition : MonoBehaviour {
    internal RectTransform target;
    void LateUpdate() {
        if(!target)return;
        if(transform.localPosition!=target.localPosition)transform.localPosition=target.localPosition;
    }
}

static class MenuBranding {
    const string GitHub = "https://github.com/victor-singrax/Ascenso";
    static readonly Lazy<Type> openUrlType = new Lazy<Type>(()=>AccessTools.TypeByName("UT_OpenURL"));
    static Sprite ascensoLogo, modLogo;
    static string modUrl;

    internal static void Start(Dictionary<string,byte[]> pack) {
        ascensoLogo=Load(Convert.FromBase64String(Icon));
        if(pack.TryGetValue("@ascenso/menu-logo",out var png))modLogo=Load(png);
        if(pack.TryGetValue("@ascenso/menu-link",out var link) && link!=null && link.Length<=2048) {
            if(Uri.TryCreate(System.Text.Encoding.UTF8.GetString(link),UriKind.Absolute,out var uri)
                && (uri.Scheme=="https" || uri.Scheme=="http") && uri.UserInfo.Length==0)
                modUrl=uri.AbsoluteUri;
        }
        UnityEngine.SceneManagement.SceneManager.sceneLoaded += (scene,mode)=>Attach();
        Attach();
    }

    internal static Action<RectTransform,float> AddVariant;
    internal static Sprite Load(byte[] png) {
        if(png==null || png.Length<33 || png.Length>4*1024*1024 ||
           BitConverter.ToString(png,0,8)!="89-50-4E-47-0D-0A-1A-0A" ||
           png[16]!=0 || png[17]!=0 || png[20]!=0 || png[21]!=0 ||
           ((png[18]<<8)|png[19])>2048 || ((png[22]<<8)|png[23])>2048)return null;
        var texture=new Texture2D(2,2,TextureFormat.RGBA32,false);
        if(ImageConversion.LoadImage(texture,png,true))
            return Sprite.Create(texture,new Rect(0,0,texture.width,texture.height),new Vector2(.5f,.5f));
        UnityEngine.Object.Destroy(texture);
        return null;
    }

    static bool IsDiscord(Button button) {
        if(button.name.IndexOf("discord",StringComparison.OrdinalIgnoreCase)>=0)return true;
        var type=openUrlType.Value;
        if(type==null)return false;
        var address=AccessTools.Field(type,"address");
        if(address==null)return false;
        foreach(var component in button.GetComponents(type))
            if(address.GetValue(component) is string url && Uri.TryCreate(url,UriKind.Absolute,out var uri)
               && (uri.Host=="discord.gg" || uri.Host=="discord.com"))return true;
        for(int i=0;i<button.onClick.GetPersistentEventCount();i++) {
            var target=button.onClick.GetPersistentTarget(i);
            if(target && type.IsInstanceOfType(target) && address.GetValue(target) is string link
               && Uri.TryCreate(link,UriKind.Absolute,out var parsed)
               && (parsed.Host=="discord.gg" || parsed.Host=="discord.com"))return true;
        }
        return false;
    }

    static void Attach() {
        foreach(var button in UnityEngine.Object.FindObjectsOfType<Button>(true)) {
            if(!IsDiscord(button))continue;
            var rect=button.transform as RectTransform;
            if(!rect || !rect.parent)continue;
            string groupName="Ascenso branding "+rect.GetInstanceID();
            if(rect.parent.Find(groupName))continue;
            // A sibling shares the Discord button's location without sharing pointer events.
            var group=new GameObject(groupName,typeof(RectTransform),typeof(LayoutElement));
            group.GetComponent<LayoutElement>().ignoreLayout=true;
            var placement=(RectTransform)group.transform;
            placement.SetParent(rect.parent,false);
            placement.anchorMin=rect.anchorMin;
            placement.anchorMax=rect.anchorMax;
            placement.pivot=rect.pivot;
            placement.sizeDelta=rect.sizeDelta;
            placement.anchoredPosition3D=rect.anchoredPosition3D;
            placement.localScale=rect.localScale;
            placement.localRotation=rect.localRotation;
            group.AddComponent<BrandingPosition>().target=rect;
            Add(placement,"Ascenso link",ascensoLogo,GitHub,0,1);
            Add(placement,"Mod logo",modLogo,modUrl,1.2f,2.2f);
            AddVariant?.Invoke(placement,modLogo?3.8f:1.4f);
        }
    }

    static void Add(RectTransform anchor,string name,Sprite sprite,string link,float offset,float width) {
        if(!sprite)return;
        float size=Math.Max(32,Math.Abs(anchor.rect.height));
        var child=new GameObject(name,typeof(RectTransform),typeof(Image));
        var rect=(RectTransform)child.transform;
        rect.SetParent(anchor,false);
        rect.anchorMin=rect.anchorMax=new Vector2(0,.5f);
        rect.pivot=new Vector2(1,.5f);
        rect.anchoredPosition=new Vector2(-size*(offset+.18f),0);
        rect.sizeDelta=new Vector2(size*width,size*.88f);
        var image=child.GetComponent<Image>();
        image.sprite=sprite;
        image.preserveAspect=true;
        var normal=new Color(.76f,.76f,.76f,1f);
        image.color=normal;
        if(!string.IsNullOrEmpty(link)) {
            var button=child.AddComponent<Button>();
            button.targetGraphic=image;
            image.color=Color.white;
            var colors=button.colors;
            colors.normalColor=normal;
            colors.highlightedColor=Color.white;
            colors.selectedColor=Color.white;
            colors.pressedColor=new Color(.62f,.62f,.62f,1f);
            colors.fadeDuration=.12f;
            button.colors=colors;
            button.onClick.AddListener(()=>Application.OpenURL(link));
        } else {
            var hover=child.AddComponent<UnityEngine.EventSystems.EventTrigger>();
            var enter=new UnityEngine.EventSystems.EventTrigger.Entry {
                eventID=UnityEngine.EventSystems.EventTriggerType.PointerEnter
            };
            enter.callback.AddListener(_=>image.color=Color.white);
            hover.triggers.Add(enter);
            var exit=new UnityEngine.EventSystems.EventTrigger.Entry {
                eventID=UnityEngine.EventSystems.EventTriggerType.PointerExit
            };
            exit.callback.AddListener(_=>image.color=normal);
            hover.triggers.Add(exit);
        }
    }

    // Transparent Ascenso mark, embedded so exported mods are self-contained.
    const string Icon = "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";
}
