using BepInEx;
using HarmonyLib;
using Newtonsoft.Json;
using System;
using System.IO;
using System.Collections.Generic;
using TMPro;
using UnityEngine;
using UnityEngine.UI;

[BepInPlugin("ascenso.whiteknuckle", "Ascenso", "0.6.0")]
public class Ascenso : BaseUnityPlugin {
    static Dictionary<string,string> translations;
    static DynamicText counters;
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
        counters = new DynamicText(translations);
        var harmony = new Harmony("ascenso.whiteknuckle");
        foreach (var type in new [] { typeof(TMP_Text),typeof(Text) }) {
            harmony.Patch(AccessTools.PropertySetter(type,"text"),prefix:new HarmonyMethod(typeof(Ascenso),"Replace"));
            var enable = AccessTools.Method(type,"OnEnable");
            if (enable != null && enable.DeclaringType == type)
                harmony.Patch(enable,postfix:new HarmonyMethod(typeof(Ascenso),"Refresh"));
        }
        UnityEngine.SceneManagement.SceneManager.sceneLoaded += (scene,mode) => ApplyScene();
        ApplyScene();
        Logger.LogInfo("Ascenso: " + translations.Count + " entries");
    }

    static void Replace(ref string __0) {
        if (string.IsNullOrWhiteSpace(__0)) return;
        string value;
        if (translations.TryGetValue(__0,out value) || counters.TryTranslate(__0,out value)) __0=value;
        else if (capture && known.Count<30000 && known.Add(__0)) pending.Add(__0);
    }

    static void Refresh(Component __instance) {
        var tmp = __instance as TMP_Text;
        var legacy = __instance as Text;
        string before = tmp != null ? tmp.text : legacy != null ? legacy.text : null;
        string after = before;
        Replace(ref after);
        if (before == after) return;
        if (tmp != null) tmp.text = after;
        else legacy.text = after;
    }

    static void ApplyScene() {
        foreach (var text in UnityEngine.Object.FindObjectsOfType<TMP_Text>()) Refresh(text);
        foreach (var text in UnityEngine.Object.FindObjectsOfType<Text>()) Refresh(text);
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
