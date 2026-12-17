using BepInEx;
using HarmonyLib;
using Newtonsoft.Json;
using System;
using System.IO;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[BepInPlugin("ascenso.whiteknuckle", "PLUGIN_NAME_____________________________________________________________________", "0.6.3")]
public class Ascenso : BaseUnityPlugin {
    static Dictionary<string,string> translations;
    static DynamicText counters;
    static readonly Dictionary<string,string> labels = new Dictionary<string,string>(StringComparer.OrdinalIgnoreCase);
    static readonly HashSet<string> localized = new HashSet<string>();

    static HashSet<string> known = new HashSet<string>();
    static HashSet<string> pending = new HashSet<string>();
    static bool capture;
    string directory;
    float nextFlush;

    void Awake() {
        directory = Path.GetDirectoryName(Info.Location);
        capture = Config.Bind("Editor","Capture",false,"Record unknown UI strings locally for translation").Value;
        translations = JsonConvert.DeserializeObject<Dictionary<string,string>>(
            File.ReadAllText(Path.Combine(directory,"translations.json")));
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
        counters = new DynamicText(translations);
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

    static void Replace(ref string __0) {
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
        string after = before;
        Replace(ref after);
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
        if (tmp != null) tmp.text = after;
        else legacy.text = after;
    }

    static void ApplyScene() {
        foreach (var text in UnityEngine.Object.FindObjectsOfType<TMP_Text>(true)) Refresh(text);
        foreach (var text in UnityEngine.Object.FindObjectsOfType<Text>(true)) Refresh(text);
    }

    void Update() {
        if (Time.unscaledTime < nextFlush) return;
        nextFlush=Time.unscaledTime+5;
        Flush();
    }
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
