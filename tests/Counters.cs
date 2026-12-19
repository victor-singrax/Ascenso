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
          {"Perks ({0}/{1})","Vantagens ({0}/{1})"},
          {"Challenges ({0}/{1})","Desafios ({0}/{1})"},
          {"Gamemodes ({0}/{1})","Modos ({0}/{1})"},
          {"CLIMBED {0} METERS","{0} METROS ESCALADOS"},
          {"Hammer","Martelo"},
          {"Voices","Vozes"},{"VOICES","VOZES"},
          {"Runs: {0}","Tentativas: {0}"},
          {"Time: {0}","Tempo: {0}"},
          {"Speed: {0} m/s","Velocidade: {0} m/s"},
          {"Material: {0}/{1}","De {1}, tenho {0}"},
          {"{0} Items","{0} itens"},
          {"BANK: {runRoaches}","BANCO: {runRoaches}"}
        };
        entries["BEST CLIMB - "]="MELHOR - ";
        entries[" METERS AT "]=" METROS A ";
        entries["{0}\nCapacity: {1}x"]="{0}\nCapacidade: {1}x";
        entries["Cans Recycled"]="Latas recicladas";
        entries["<color=yellow>New Best Time: "]="<color=yellow>Recorde: ";
        entries["<color=grey>Dev Time Beaten ("]="<color=grey>Tempo superado (";
        var map=new DynamicText(entries);
        Expect(map,"BEST CLIMB - 45 METERS AT 2M/S","MELHOR - 45 METROS A 2M/S");
        Expect(map,"Disk A\nCapacity: 3x","Disk A\nCapacidade: 3x");
        Expect(map,"Cans Recycled <color=grey>(2)","Latas recicladas <color=grey>(2)");
        Expect(map,"<color=yellow>New Best Time: 02:01\n<color=grey>Dev Time Beaten (02:10)","<color=yellow>Recorde: 02:01\n<color=grey>Tempo superado (02:10)");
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
        Expect(map,"Perks (3/5)","Vantagens (3/5)");
        Expect(map,"Challenges (4/5)","Desafios (4/5)");
        Expect(map,"Gamemodes (5/5)","Modos (5/5)");
        Expect(map,"CLIMBED 50 METERS","50 METROS ESCALADOS");
        Expect(map,"CLIMBED 1250 METERS","1250 METROS ESCALADOS");
        var perks=new DynamicText(new Dictionary<string,string>{
            {"Friends Upstairs","Amigos Lá \nem Cima"},{"(+)Gain {%addReach}%","(+)Ganhe {%addReach}%"},
            {"Story","História"}
        });
        const string perkHead="<color=#ff61a3>", perkBody="</color>\n<color=#C7C7C7><color=\"grey\">+ </color>",
            perkTail="<color=\"grey\"><size=12><i>\n<i>";
        Expect(perks,perkHead+"Friends Upstairs"+perkBody+"Gain 110%"+perkTail+"Story</color>",
            perkHead+"Amigos Lá em Cima"+perkBody+"Ganhe 110%"+perkTail+"História</color>");
        var hud=new DynamicText(new Dictionary<string,string>{
            {"{Hand-Left} - LEFT HAND     :     RIGHT HAND - {Hand-Right}","{Hand-Left} - MÃO ESQUERDA    :     MÃO DIREITA - {Hand-Right}"},
            {"Cold Storage","Armazém Gelado"},{"Core","Núcleo"}
        });
        const string left="<sprite name=\"controller/mouse/left_button\">",right="<sprite name=\"controller/mouse/right_button\">";
        Expect(hud,left+" - LEFT HAND     :     RIGHT HAND - "+right,left+" - MÃO ESQUERDA    :     MÃO DIREITA - "+right);
        Expect(hud,"<size=40>Silos</size>\n<color=grey>Cold Storage","<size=40>Silos</size>\n<color=grey>Armazém Gelado");
        Expect(hud,"<size=40>Core</size>\n<color=grey>Unknown</color>","<size=40>Núcleo</size>\n<color=grey>Unknown</color>");
        var gear=new DynamicText(new Dictionary<string,string>{
            {"Binding","Vínculo"},{"Trinket","Amuleto"},{"Name","Nome"},{"Effect","Efeito"},{"Lore","História"},
            {"Locked Trinket","Amuleto Trancado"},{"Buy","Compre"}
        });
        Expect(gear,"<color=grey>Trinket:</color> <color=#FF8AFF>Name. </color>Effect\n<color=grey>Lore</color>",
            "<color=grey>Amuleto:</color> <color=#FF8AFF>Nome. </color>Efeito\n<color=grey>História</color>");
        Expect(gear,"<color=grey>Binding:</color> <color=red><shimmer s=0.1>Name</shimmer></color>. <shake a=0.01>Effect</shake>\n<color=grey></color>",
            "<color=grey>Vínculo:</color> <color=red><shimmer s=0.1>Nome</shimmer></color>. <shake a=0.01>Efeito</shake>\n<color=grey></color>");
        Expect(gear,"<color=grey>Locked Trinket: </color><color=#FF8AFF>Name</color>\n<color=grey>Unlock Requirement: Buy (1/2)</color>",
            "<color=grey>Amuleto Trancado: </color><color=#FF8AFF>Nome</color>\n<color=grey>Unlock Requirement: Compre (1/2)</color>");
        const string color="Shimmer Color\n<color=grey>Blue And Pink ({0}/{1})";
        const string locked="<size=20>REDACTED</size>\n<color=grey>";
        const string score="<color=red><size=24>Score: {0}</size></color>\n<color=yellow>Distance: {1}m</color>\nRun Playtime: {2}\nSpeed: {3}m/s";
        map=new DynamicText(new Dictionary<string,string>{
            {"Silos Tile Unlocks","Blocos dos Silos"}, {"All Tiles Unlocked","Tudo desbloqueado"},
            {color,"Cor ({0}/{1})"}, {"[REDACTED]","[CENSURADO]"}, {"LOCKED","BLOQUEADO"},
            {locked+"Progress: {0}/{1} Used</color>","Progresso: {0}/{1}"},
            {score,"Resumo: {0} {1} {2} {3}"},{"Date: {0}\n","Data: {0}\n"}
        });
        Expect(map,color.Replace("{0}","8").Replace("{1}","9"),"Cor (8/9)");
        Expect(map,"<size=20>SILOS TILE UNLOCKS</size>\n<color=grey>All Tiles Unlocked</color>",
            "<size=20>BLOCOS DOS SILOS</size>\n<color=grey>Tudo desbloqueado</color>");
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
