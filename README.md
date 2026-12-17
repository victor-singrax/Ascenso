# Ascenso

A desktop translation editor for **White Knuckle** on Windows and Linux.

I built Ascenso because I wanted an easier way to translate White Knuckle into Brazilian Portuguese. I wanted to work directly from the game I had installed, keep track of unfinished lines, and pick up where I left off after an update. You can use it for other languages too.

[Download the latest release](https://github.com/victor-singrax/Ascenso/releases/latest) · [Build from source](BUILD.md) · [Report an issue](https://github.com/victor-singrax/Ascenso/issues)

![Ascenso showing an English interface and a sample Brazilian Portuguese project](docs/editor.png)

*Example project with sample lines. The editor does not include a finished translation or the game.*

## Getting started

1. Download the **Windows** or **Linux** ZIP from Releases and extract the entire folder. Keep the companion tools next to the executable.
2. On Windows x64, run `Ascenso.exe`. You need the WebView2 Runtime. On Linux x64, run `./Ascenso` with GTK 3 and WebKitGTK 4.1 installed. If your archive manager drops executable permissions, run `chmod +x Ascenso gh uv` first.
3. Open **Projects → New project** and choose the language you are translating into. Use a separate project for each language. The gear in the toolbar changes the editor language and theme independently.
4. Choose **Scan game folder** and select your local `White Knuckle` or `White Knuckle_Data` directory. The first scan needs an internet connection so uv can fetch Python 3.12 and UnityPy 1.25.4. You can also import JSON without scanning a game.
5. Translate a line, keeping formatting tags and placeholders intact. Press **Ctrl+Enter** to move forward and **Ctrl+F** to search. Use the glossary for recurring terms and notes for context.

## Editing long lines

Choose **Focus mode** to place the original on the left and your translation on the right. Local autosave waits one second after you stop typing. Press **Esc** to return. For formatted lines, copy the original first and translate only the words. Keep tags such as `<size=24>` and `</size>` and placeholders such as `{0}` intact. The editor flags missing or extra codes and changes to tag order.

## Similar entries

Ascenso suggests entries with at least 70% text similarity, ignoring formatting tags and placeholders. Open a suggestion to translate it separately. Each entry keeps its own translation and review status.

## Live counters

Translate `Runs: {0}` as `Tentativas: {0}`. Ascenso inserts the current number at runtime. Keep each placeholder, including repeated ones. You can change the order of indexed values where needed. For example, `Page {0}/{1}` can become `Página {0} de {1}`. Incorrect placeholders block mod export until you fix the line or flag it for review.

Older UI examples are converted when opened. Rescan the game for additional counters, then export a new ZIP and update both plugin files. The plugin matches complete formatted strings. It cannot automatically translate every dynamic string, including fragments embedded in larger messages.

## Working through a game update

Back up your project, then rescan from **Texts**. Changed entries with stable keys retain their translations and are flagged for review. Missing entries are archived. Some UI keys use the source text, so a rewrite can appear as a new line and an archived line.

Category filters help you start with menus, focus on dialogue, or find unfinished work. Progress counts translated lines, including those awaiting review. Export excludes archived entries and translations marked for review.

The scanner was tested against Steam build 27293089. It filters known debug and console text, but some unused strings may remain. Images, dynamically constructed text and changed game layouts can limit coverage.

## Saving and syncing

Ascenso saves locally in SQLite. Use **Projects → Download backup** for a portable JSON copy. Restore it as a new project to keep your original intact.

| Platform | Local data folder |
| --- | --- |
| Windows | `%APPDATA%\app.ascenso.editor\` |
| Linux | `~/.local/share/app.ascenso.editor/` by default |

GitHub is optional. Connect through the browser, then choose a separate repository for each translation project. The bundled GitHub CLI manages authentication using your active account. If a system credential store is unavailable, the CLI may store credentials in its local configuration file.

**Private is the default.** A public project exposes the original text, translations, notes, glossary and repository history. Check what you have permission to share before making a project public. Changing it back to private cannot recall downloaded copies. Changing visibility affects the entire repository.

On another computer, connect the same account, enter the repository name, select its visibility and choose **Open GitHub backup**. Auto-sync checks the linked project on open, checks linked projects every five minutes while the editor is available, and syncs on normal exit. You can also use **Sync now**. Independent edits merge automatically. If both computers edited the same field, choose which version to keep.

Each repository stores a compressed snapshot at `ascenso.json.gz`. The current compressed size limit is about 1 MB. If offline, save locally and sync before moving to another computer.

## Testing translations in White Knuckle

Use **Apply** to test your own work and **Export mod** to share it with players. Both use the same rules for eligible translations.

| Feature | Apply to game | Export ZIP or publish on GitHub |
| --- | --- | --- |
| Translations, live counters and Portuguese accents | Yes | Yes |
| Load translations | At startup and when the file changes | Once at startup |
| Live edits while playing | Yes | No |
| FileSystemWatcher | Included | Absent |
| Check the translation file every 500 ms | No | No |
| Accept a Stop request from Ascenso | Yes | No |

1. Install BepInEx 5. Close White Knuckle before installing or updating the test plugin. If Ascenso cannot find your Steam library, choose **Export mod → Select game folder**.
2. Click **Apply** to install the test plugin and translations directly in the game folder. The test folder and DLL start with `DEV_DO_NOT_SHIP_`. Apply migrates the previous Ascenso installation with the game closed. The info button beside Apply explains both builds and opens Export mod. When replacing files, it keeps the previous versions as `plugin.bak` and `translations.json.bak`.
3. Click **Play** to launch White Knuckle through Steam. Once the game is running, the button changes to **Stop**. Save your progress first. After confirmation, the test plugin requests a normal game exit.
4. Turn on **Live** to apply the current project immediately. After you stop typing for one second, Ascenso sends updated translations to the game. Switch projects or close the editor to turn Live off.

With Live off, you can still click **Apply** to refresh translations manually. The test plugin listens for file changes through `FileSystemWatcher` and refreshes loaded UI text when it receives a notification. It does not repeatedly check the file timestamp. Game process detection runs separately in the desktop editor.

**For distribution**, use the exported ZIP. Copying the plugin directly out of your test installation would also copy its development features. Players can use the exported mod without installing Ascenso.

## Exporting a playable mod

Choose **Export mod** and enter a plugin name to build a ZIP containing the plugin and ready translations. If you rename an installed plugin, remove its old folder before installing the new one. Install BepInEx 5 for White Knuckle and extract the mod ZIP into the game folder. On Linux, verify that BepInEx loads under Proton. Use one translation pack at a time. WKTranslator is not required.

The experimental plugin handles exact strings and numeric templates in Unity UI and TextMeshPro. For compatible static TextMeshPro fonts, it builds missing Portuguese accents in memory from the original letters. Rho and Rho Glow reuse the unaccented symbols. Some small fonts may show faint marks. Images remain unchanged. Test menus, special characters and subtitles in game before distributing a pack.

To collect missing text, start the game with the plugin installed, close it, then set `Capture = true` in `BepInEx/config/ascenso.whiteknuckle.cfg`. Play again and import `BepInEx/plugins/<plugin name>/capture.jsonl` through **Texts**. Review captures for personal information and disable capture when finished.

To publish a mod, choose an existing repository with at least one commit under **GitHub Releases**. Check its visibility and the suggested version before publishing. A separate public distribution repository lets you keep your working project private. The first suggested version is `v1.0.0`. Subsequent releases increment the patch number of the highest stable three-part version found in tags and releases.

## About

Ascenso is an independent fan project. It is not affiliated with the developers or publisher of White Knuckle. You need your own installation to scan the game. The editor uses Tauri, React, SQLite and UnityPy. Release packages include GitHub CLI and uv with their license notices.
