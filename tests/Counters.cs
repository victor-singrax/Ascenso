using System;
using System.Collections.Generic;
using System.IO;
using System.Text;
class CounterTest {
    static int passed;
    static void Expect(DynamicText map,string source,string expected) {
        string result;
        bool found=map.TryTranslate(source,out result);
        if(result!=expected || found!=(source!=expected))throw new Exception(source+" => "+result+" expected "+expected);
        passed++;
    }
    static void Main(string[] args) {
        var entries=new Dictionary<string,string>{
          {"Hands (1/3)","Mãos (1/3)"},
          {"Hammer","Martelo"},
          {"Voices","Vozes"},{"VOICES","VOZES"},
          {"Runs: {0}","Tentativas: {0}"},
          {"Time: {0}","Tempo: {0}"},
          {"Speed: {0} m/s","Velocidade: {0} m/s"},
          {"Material: {0}/{1}","De {1}, tenho {0}"},
          {"{0} Items","{0} itens"},
          {"BANK: {runRoaches}","BANCO: {runRoaches}"}
        };
        var map=new DynamicText(entries);
        Expect(map,"Hands (2/3)","Mãos (2/3)");
        Expect(map,"Hands (3/3)","Mãos (3/3)");
        Expect(map,"Voices (1/2)","Vozes (1/2)");
        Expect(map,"VOICES (2/2)","VOZES (2/2)");
        Expect(map,"Hammer (12/14)","Martelo (12/14)");
        Expect(map,"Hands (2/3) extra","Hands (2/3) extra");
        Expect(map,"Other (2/3)","Other (2/3)");
        foreach(var v in new[]{"0","1","127","1,234","12.345"})Expect(map,"Runs: "+v,"Tentativas: "+v);
        Expect(map,"Runs: 15 extra","Runs: 15 extra");
        Expect(map,"Runs: none","Runs: none");
        Expect(map,"Time: 01:12:59","Tempo: 01:12:59");
        Expect(map,"Time: D:4 H:7 M:3 S:4.09","Tempo: D:4 H:7 M:3 S:4.09");
        Expect(map,"Speed: -3,4 m/s","Velocidade: -3,4 m/s");
        Expect(map,"Material: 8/12","De 12, tenho 8");
        Expect(map,"4 Items","4 itens");
        Expect(map,"BANK: 91","BANCO: 91");
        const string color="Shimmer Color\n<color=grey>Blue And Pink ({0}/{1})";
        const string locked="<size=20>REDACTED</size>\n<color=grey>";
        const string score="<color=red><size=24>Score: {0}</size></color>\n<color=yellow>Distance: {1}m</color>\nRun Playtime: {2}\nSpeed: {3}m/s";
        map=new DynamicText(new Dictionary<string,string>{
            {color,"Cor ({0}/{1})"}, {"[REDACTED]","[CENSURADO]"}, {"LOCKED","BLOQUEADO"},
            {locked+"Progress: {0}/{1} Used</color>","Progresso: {0}/{1}"},
            {score,"Resumo: {0} {1} {2} {3}"},{"Date: {0}\n","Data: {0}\n"}
        });
        Expect(map,color.Replace("{0}","8").Replace("{1}","9"),"Cor (8/9)");
        Expect(map,locked+"LOCKED</color>","<size=20>CENSURADO</size>\n<color=grey>BLOQUEADO</color>");
        Expect(map,locked+"Progress: 3/10 Used</color>","Progresso: 3/10");
        Expect(map,score.Replace("{0}","1,234").Replace("{1}","57.2").Replace("{2}","M:2 S:9.7").Replace("{3}","3.7")+"\nDate: 12/16/2026\n",
            "Resumo: 1,234 57.2 M:2 S:9.7 3.7\nData: 12/16/2026\n");
        if(args.Length>0) {
          var all=new Dictionary<string,string>();
          foreach(var line in File.ReadAllLines(args[0])) {
            string s=Encoding.UTF8.GetString(Convert.FromBase64String(line));
            all[s]="PT "+s;
          }
          var batch=new DynamicText(all);
          foreach(var s in all.Keys) {
             string input=s.Replace("{0}","53").Replace("{1}","209").Replace("{2}","17").Replace("{3}","81").Replace("{runRoaches}","87");
             Expect(batch,input,"PT "+input);
          }
        }
        Console.WriteLine(passed+" passed");
    }
}
