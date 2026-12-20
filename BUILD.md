# Building Ascenso

Use Node.js 22.18 or newer, a stable Rust toolchain and the native [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for your platform. From the repository root, run

```sh
npm ci
npm run build
cargo build --locked --release --manifest-path src-tauri/Cargo.toml
node --test tests/*.mjs
cargo test --locked --release --manifest-path src-tauri/Cargo.toml
```

The desktop binary is in `src-tauri/target/release`. Copy it into a clean distribution directory with `extract.py`, `catalog.json`, GitHub CLI (`gh` 2.107.0), `uv` 0.13.16 and their license notices. Use the native binaries for the target platform. Windows requires the .exe extension and the GNU build also needs the x64 WebView2Loader.dll. The scanner uses uv to provision Python and UnityPy on demand.

## Optional plugin rebuild

Vite embeds Ascenso.dll for ZIP exports. Direct installation uses Ascenso.Test.dll embedded in the Rust backend. To rebuild it from Ascenso.cs, set CORE to your BepInEx 5.4.23.4 core directory and MANAGED to your local White Knuckle_Data/Managed folder. With the Mono C# compiler installed, run the following in Bash.

```sh
build_plugin() {
mcs -target:library "$@" Ascenso.cs DynamicText.cs Accents.cs LiveWatcher.cs Voices.cs \
  -r:"$CORE/BepInEx.dll" -r:"$CORE/0Harmony.dll" \
  -r:"$MANAGED/UnityEngine.CoreModule.dll" -r:"$MANAGED/UnityEngine.UIModule.dll" -r:"$MANAGED/UnityEngine.UI.dll" \
  -r:"$MANAGED/UnityEngine.AudioModule.dll" -r:"$MANAGED/UnityEngine.ImageConversionModule.dll" -r:"$MANAGED/UnityEngine.TextCoreFontEngineModule.dll" -r:"$MANAGED/UnityEngine.TextRenderingModule.dll" \
  -r:"$MANAGED/Unity.TextMeshPro.dll" -r:"$MANAGED/Newtonsoft.Json.dll" \
  -r:"$MANAGED/netstandard.dll" -r:"$MANAGED/UnityEngine.dll"
}
build_plugin -out:Ascenso.dll
build_plugin -define:ASCENSO_TEST -out:Ascenso.Test.dll TestToolkit.cs \
  -r:"$MANAGED/Assembly-CSharp.dll" -r:"$MANAGED/ALINE.dll" \
  -r:"$MANAGED/UnityEngine.IMGUIModule.dll" -r:"$MANAGED/UnityEngine.InputLegacyModule.dll"
mcs -define:ASCENSO_TEST -out:WatcherTest.exe LiveWatcher.cs tests/LiveWatcher.cs
mono WatcherTest.exe

```

Rebuild the frontend and desktop binary after replacing the plugin. Do not commit game libraries, captured text, credentials or translation backups.

Test the compiled counter matcher with Mono from the project root.

```sh
mcs -r:Ascenso.dll -out:CounterTest.exe tests/Counters.cs
mono CounterTest.exe
```

### Review tools

Run `npm ci` before compiling Rust. The executable embeds the dictionary data and the font reader. Include the eight dictionary licenses in each distribution. Run this from the project root with the distribution directory in `app`.

```sh
mkdir -p "$app/licenses"
for f in node_modules/dictionary-*/license; do
  cp "$f" "$app/licenses/$(basename "$(dirname "$f")").txt"
done
```

The optional GitHub release check uses system curl. Font preview uses the same uv and UnityPy setup as extraction.

The executable embeds font_io.py with the preview reader. Font conversion runs in a separate uv environment with FontTools, contourpy, SciPy and UnityPy. The first use needs internet access for any missing packages.
