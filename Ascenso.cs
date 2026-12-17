using BepInEx;
using HarmonyLib;
using Newtonsoft.Json;
using System;
using System.IO;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[BepInPlugin("ascenso.whiteknuckle", "PLUGIN_NAME_____________________________________________________________________", "0.7.1")]
public class Ascenso : BaseUnityPlugin {
    static Dictionary<string,string> translations;
    static DynamicText counters;
    static readonly Dictionary<string,string> labels = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    static readonly HashSet<string> localized = new HashSet<string>();

    static HashSet<string> known = new HashSet<string>();
    static HashSet<string> pending = new HashSet<string>();
    static bool capture;
    string directory;


    void Awake() {
        directory = Path.GetDirectoryName(Info.Location);
        capture = Config.Bind("Editor","Capture",false,"Record unknown UI strings locally for translation").Value;
#if ASCENSO_TEST
        try {
            File.Delete(Path.Combine(directory,LiveWatcher.QuitFile));
            watcher=new LiveWatcher(directory);
        } catch(Exception e) { Logger.LogWarning("Live unavailable: "+e.Message); }
#endif
        LoadTranslations();
        if(capture) InvokeRepeating("Flush",5f,5f);
        var harmony = new Harmony("ascenso.whiteknuckle");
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
    static bool applying;
    class Display { public string source, rendered; }
    static readonly System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display> originals =
        new System.Runtime.CompilerServices.ConditionalWeakTable<Component,Display>();
#endif
    void LoadTranslations() {
        var path=Path.Combine(directory,"translations.json");

        var map=JsonConvert.DeserializeObject<Dictionary<string,string>>(File.ReadAllText(path));
        if(map==null || map.ContainsValue(null)) throw new InvalidDataException("Invalid translations");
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
        Display old;
        if(originals.TryGetValue(component,out old) && old.rendered==source && rendered==source) return;
        originals.Remove(component);
        if(source!=rendered) originals.Add(component,new Display {source=source, rendered=rendered});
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
        else if (capture && known.Count<30000 && known.Add(__0)) pending.Add(__0);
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
        if (after!=null && localized.Contains(after) && after.Length<=80 && after.IndexOfAny(new[]{'\n','<'})<0) {
            var ui=tmp as TextMeshProUGUI;
            if(ui!=null && !ui.enableAutoSizing && ui.fontSize>0) {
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
    void Update() {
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
