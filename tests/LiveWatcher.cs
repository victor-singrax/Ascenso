using System;
using System.IO;
using System.Threading;
class WatcherTest {
    static void Expect(Func<bool> result,string label) {
        if(!SpinWait.SpinUntil(result,5000)) throw new Exception(label);
        Console.WriteLine("OK "+label);
    }
    static void Main(string[] args) {
        string dir=Path.Combine(Path.GetTempPath(),Guid.NewGuid().ToString());
        Directory.CreateDirectory(dir);
        try {
            string json=Path.Combine(dir,"translations.json");
            File.WriteAllText(json,"{}");
            using(var watcher=new LiveWatcher(dir)) {
                File.WriteAllText(Path.Combine(dir,"translations.json.bak"),"backup");
                Thread.Sleep(300);
                if(watcher.TakeReload()||watcher.TakeQuit())throw new Exception("backup");
                if(args.Length>0) {
                    File.WriteAllText(args[0],dir);
                } else {
                    string tmp=Path.Combine(dir,"tmp");
                    File.WriteAllText(tmp,"new");
                    File.Replace(tmp,json,null);
                }
                Expect(watcher.TakeReload,"atomic replacement");
                Thread.Sleep(300);
                watcher.TakeReload();
                File.WriteAllText(json,"edit");
                Expect(watcher.TakeReload,"normal write");
                Thread.Sleep(300);
                watcher.TakeReload();
                File.WriteAllText(Path.Combine(dir,"variants.json"),"{}");
                Expect(watcher.TakeReload,"variant edit");
                string marker=Path.Combine(dir,LiveWatcher.OriginalFile);
                File.WriteAllText(marker,"original");
                Expect(watcher.TakeReload,"original preview");
                Thread.Sleep(300);
                watcher.TakeReload();
                File.Delete(marker);
                Expect(watcher.TakeReload,"translated preview");
                File.WriteAllText(Path.Combine(dir,LiveWatcher.QuitFile),"quit");
                Expect(watcher.TakeQuit,"quit request");
            }
        } finally { Directory.Delete(dir,true); }
    }
}
