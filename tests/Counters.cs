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
          {"Runs: {0}","Tentativas: {0}"},
          {"Time: {0}","Tempo: {0}"},
          {"Speed: {0} m/s","Velocidade: {0} m/s"},
          {"Material: {0}/{1}","De {1}, tenho {0}"},
          {"{0} Items","{0} itens"},
          {"BANK: {runRoaches}","BANCO: {runRoaches}"}
        };
        var map=new DynamicText(entries);
        foreach(var v in new[]{"0","1","127","1,234","12.345"})Expect(map,"Runs: "+v,"Tentativas: "+v);
        Expect(map,"Runs: 15 extra","Runs: 15 extra");
        Expect(map,"Runs: none","Runs: none");
        Expect(map,"Time: 01:12:59","Tempo: 01:12:59");
        Expect(map,"Time: D:4 H:7 M:3 S:4.09","Tempo: D:4 H:7 M:3 S:4.09");
        Expect(map,"Speed: -3,4 m/s","Velocidade: -3,4 m/s");
        Expect(map,"Material: 8/12","De 12, tenho 8");
        Expect(map,"4 Items","4 itens");
        Expect(map,"BANK: 91","BANCO: 91");
        if(args.Length>0) {
          var all=new Dictionary<string,string>();
          foreach(var line in File.ReadAllLines(args[0])) {
            string s=Encoding.UTF8.GetString(Convert.FromBase64String(line));
            all[s]="PT "+s;
          }
          var batch=new DynamicText(all);
          foreach(var s in all.Keys) {
             string input=s.Replace("{0}","53").Replace("{1}","209").Replace("{runRoaches}","87");
             Expect(batch,input,"PT "+input);
          }
        }
        Console.WriteLine(passed+" passed");
    }
}
