#if ASCENSO_TEST
using System;
using System.IO;
using System.Threading;

// Callbacks can run on worker threads. Only the Unity thread may touch the UI.
internal sealed class LiveWatcher : IDisposable {
    internal const string OriginalFile="ascenso.original";
    internal const string QuitFile="ascenso.quit";
    readonly FileSystemWatcher watcher;
    int reload, quit, failed;

    public LiveWatcher(string directory) {
        watcher=new FileSystemWatcher(directory);
        try {
            watcher.NotifyFilter=NotifyFilters.FileName | NotifyFilters.LastWrite | NotifyFilters.Size;
            watcher.Created+=Changed;
            watcher.Changed+=Changed;
            watcher.Renamed+=Changed;
            watcher.Deleted+=Changed;
            watcher.Error+=(sender,args)=>Interlocked.Exchange(ref failed,1);
            watcher.EnableRaisingEvents=true;
        } catch { watcher.Dispose(); throw; }
    }
    void Changed(object sender,FileSystemEventArgs e) {
        if(string.Equals(Path.GetFileName(e.Name),"translations.json",StringComparison.OrdinalIgnoreCase) ||
            string.Equals(Path.GetFileName(e.Name),"variants.json",StringComparison.OrdinalIgnoreCase) ||
            string.Equals(Path.GetFileName(e.Name),OriginalFile,StringComparison.OrdinalIgnoreCase))
            Interlocked.Exchange(ref reload,1);
        else if(string.Equals(Path.GetFileName(e.Name),QuitFile,StringComparison.OrdinalIgnoreCase))
            Interlocked.Exchange(ref quit,1);
    }
    public bool TakeReload() {return Interlocked.Exchange(ref reload,0)!=0;}
    public bool TakeQuit() {return Interlocked.Exchange(ref quit,0)!=0;}
    public bool TakeError() {return Interlocked.Exchange(ref failed,0)!=0;}
    public void Dispose() {watcher.Dispose();}
}
#endif
