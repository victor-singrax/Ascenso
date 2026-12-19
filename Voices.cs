using System;
using System.IO;
using System.Reflection;
using System.Reflection.Emit;
using System.Collections.Generic;
using HarmonyLib;
using Newtonsoft.Json;
using UnityEngine;

internal static class Voices {
    static Dictionary<string,string> files;
    static string root;
    static readonly Dictionary<string,AudioClip> cache = new Dictionary<string,AudioClip>();
    internal static void Start(string directory,Harmony harmony) {
        string manifest=Path.Combine(directory,"voices.json");
        if(!File.Exists(manifest)) return;
        files=JsonConvert.DeserializeObject<Dictionary<string,string>>(File.ReadAllText(manifest));
        if(files==null || files.Count==0) return;
        root=Path.Combine(directory,"Voices");
        // Substitute at the point of playback, leaving the game's clip references and subtitle IDs intact.
        foreach(var target in new[]{"AnnouncementSource:PlayAnnouncement","AnnouncementSource:ForceAnnouncement",
            "AudioManager:PlaySound","AudioManager:PlayUISound","App_DocumentReader:Start",
            "ENV_Radio:Play","ENV_Radio:SetStation","ItemExecutionModule_Radio:Execute",
            "DEN_EngravedDoor:Update"}) {
            var parts=target.Split(':');
            var type=AccessTools.TypeByName(parts[0]);
            if(type==null) continue;
            foreach(var method in AccessTools.GetDeclaredMethods(type)) {
                if(method.Name!=parts[1]) continue;
                try { harmony.Patch(method,transpiler:new HarmonyMethod(typeof(Voices),"Patch")); }
                catch(Exception e) { Debug.LogWarning("Voice "+target+": "+e.Message); }
            }
        }
    }
    static IEnumerable<CodeInstruction> Patch(IEnumerable<CodeInstruction> instructions) {
        var setter=AccessTools.PropertySetter(typeof(AudioSource),"clip");
        foreach(var ins in instructions) {
            if(setter.Equals(ins.operand)) {
                ins.opcode=OpCodes.Call;
                ins.operand=AccessTools.Method(typeof(Voices),"Assign");
            }
            yield return ins;
        }
    }
    internal static void Assign(AudioSource source,AudioClip original) {
        source.clip=Resolve(original);
    }
    static AudioClip Resolve(AudioClip original) {
        if(!original) return original;
        string name=original.name,file;
        if(!files.TryGetValue(name,out file)) return original;
        AudioClip clip;
        if(cache.TryGetValue(name,out clip) && clip) return clip;
        try {
            if(string.IsNullOrEmpty(file)||file.IndexOfAny(new[]{'/','\\',':'})>=0||!file.EndsWith(".wav")) return original;
            string path=Path.Combine(root,file);
            if(new FileInfo(path).Length>128*1024*1024) return original;
            var bytes=File.ReadAllBytes(path);
            int channels,rate;
            var pcm=Decode(bytes,out channels,out rate);
            clip=AudioClip.Create(name,pcm.Length/channels,channels,rate,false);
            if(!clip.SetData(pcm,0)) { UnityEngine.Object.Destroy(clip); return original; }
            // Keep only a small number of decoded clips. Never destroy clips still in use.
            if(cache.Count>=6) cache.Clear();
            cache[name]=clip;
            return clip;
        } catch(Exception e) {
            files.Remove(name);
            Debug.LogWarning("Voice "+name+": "+e.Message);
            return original;
        }
    }
    internal static float[] Decode(byte[] b,out int channels,out int rate) {
        channels=rate=0;
        if(b.Length<44 || BitConverter.ToInt32(b,0)!=0x46464952 || BitConverter.ToInt32(b,8)!=0x45564157)
            throw new InvalidDataException("WAV");
        for(int i=12;i<=b.Length-8;) {
            int tag=BitConverter.ToInt32(b,i), size=BitConverter.ToInt32(b,i+4);
            i+=8;
            if(size<0||size>b.Length-i) break;
            if(tag==0x20746d66 && size>=16) {
                channels=BitConverter.ToInt16(b,i+2); rate=BitConverter.ToInt32(b,i+4);
                if(BitConverter.ToInt16(b,i)!=1 || BitConverter.ToInt16(b,i+14)!=16 ||
                    channels<1 || channels>2 || rate<8000 || rate>96000) break;
            }
            if(tag==0x61746164 && channels>0 && size>0 && size%(2*channels)==0) {
                var samples=new float[size/2];
                for(int n=0;n<samples.Length;n++) samples[n]=BitConverter.ToInt16(b,i+2*n)/32768f;
                return samples;
            }
            i+=size+(size&1);
        }
        throw new InvalidDataException("PCM16");
    }
}
