# Ascenso

**Translate White Knuckle while you play.** Ascenso is a desktop translation editor for Windows and Linux that lets you see your edits in the running game.

I built Ascenso because I wanted an easier way to translate **White Knuckle into Brazilian Portuguese (PT-BR)**. I wanted to see whether a translation fit a button or sounded right in a scene while I still had it open. White Knuckle is the focus, but there’s also an [experimental JSON workflow for other games](#experimental-json-workflow-for-other-games).

[Download the latest release](https://github.com/victor-singrax/Ascenso/releases/latest) · [Try Live](#live-editing) · [Team](#working-as-a-team) · [Screenshots](#features-and-themes) · [Build from source](BUILD.md) · [Report an issue](https://github.com/victor-singrax/Ascenso/issues)

## Live editing

**Keep the game open. Change a line. See it update in place.**

[![White Knuckle on the left updates as the main menu and campaign labels are edited in Ascenso on the right](docs/live-editing.gif)](docs/live-editing.gif)

These four clips show two crops of the same recording, kept in sync. When the game takes focus, it covers the editor. Watch **White Knuckle on the left** as I edit text in **Ascenso on the right**. First, **JOGAR** changes to **PLAY**. Then I type numbers to make the live updates easy to spot on the main menu and the vertical **CAMPANHA** label. You can try different wording and check the fit without restarting the game or rebuilding a ZIP.

1. **Apply** — With BepInEx 5 installed and White Knuckle closed, click **Apply** to install the test plugin.
2. **Play** — Launch the game from Ascenso and open the screen you want to translate.
3. **Live** — Turn on **Live** and edit a translation. One second after you stop typing, Ascenso sends the change to the game and the plugin refreshes matching text on screen.

Live works with text edits. Changing fonts, images or voice recordings requires a restart. When you're ready to share your translation, **Export mod** creates a standalone ZIP that players can use without Ascenso.

[Setup and test plugin details](#testing-translations-in-white-knuckle) · [Export a playable mod](#exporting-a-playable-mod)

[![Translation editor in Ocean with a preserved numeric placeholder](docs/editor.png)](docs/editor.png)

*The Ocean theme with an English interface and a sample Brazilian Portuguese project. Ascenso does not include the game or a finished translation.*

## What’s new in 0.10.3

- **Live testing** now includes an F8 toolkit with audio playback, subtitle filters, readable paper notes, perk previews and player controls. Compare original and translated text with F9 while using the translation plugin.
- **Subtitle timing** follows the original duration of each corresponding segment, including pauses encoded by the game. This helps longer or shorter translations follow the same rhythm as the English subtitles.
- **In-game coverage** improves for QuietOS documents, paper notes, perk and trinket tooltips, animated results, and the Engraved Door. Export a new ZIP to share these translation fixes with players.
- **Catalog maintenance** adds an unarchive action and keeps review-marked translations in playable mods. Unconfirmed entries stay out of progress totals and CSV exports.

## What’s new in 0.10.2

**Tools → Game images** now scans White Knuckle’s local textures and loose images. You can translate writing on walls, signs and posters alongside menu graphics and cosmetic cards.

1. Choose **Scene text** and search for `leave me alone` to find the graffiti sheet. Search also covers texture names, file paths, formats and dimensions.
2. Open either preview in **Full screen**. Move the magnifier over small lettering and scroll to adjust it from **2× to 8×**. Toggle **100%** to inspect individual pixels. Press **Esc** to return.
3. Download the original and import your edited PNG at the same dimensions. Close the game and click **Apply** to test. **Export mod** includes your replacements.

The first scan found **5,249 entries** on the tested installation. The app caches the catalog on disk and loads previews on demand. Click **Rescan** after a game update. The reviewed OCR index identifies **122 images with text**, including **13 scene textures**. It ships with the app. Rescanning refreshes the file list without running OCR. **Possible text** uses filename clues, and **Unconfirmed** may still contain stylized writing.

Check the shared texture warning before editing. Unity textures with the same name and dimensions can share a replacement. HDR previews use 8-bit PNG, so replacing them can change lighting. Some runtime textures are empty or cannot be replaced.

## What’s new in 0.10.1

- Open **Tools → CSV** to export all entries or the current category, including untranslated lines. Edit the **Tradução principal** column and import the CSV to preview and apply changes to the base translation. Empty cells keep saved translations. Replacing existing translations requires opting in.
- Undo groups typed edits by word, even when you pause mid-word. Pasted text stays a single edit.
- The formatting checker accepts translated alternatives inside `{rand:…}` and checks each block’s closing brace and colon count.

## What’s new in 0.10.0

### Translation variants and Live editing

Use **+ New variant** next to **Live** to try a different version while White Knuckle is running. Each line follows the base translation until you edit it. Restore the base text to resume following future changes. The selector controls the editor, Live, Apply and export.

Open **Tools → Variants** to compare two versions side by side. Click a difference to edit the version on the right. You can rename the base or choose its replacement. Deletion requires a five-second confirmation, and the last version is protected.

### Review and collaboration

- **Release review** lists formatting issues, extra spaces, possible clipping and open comments. Export an HTML report or jump to a line. Switching variants refreshes the export checks without duplicating messages.
- Discuss individual lines with replies and resolved threads. Update Ascenso on all team devices before syncing variants or comments.
- Search with case sensitivity, regular expressions or the notes-only filter. Review changes before applying a new game scan.
- Spelling now underlines mistakes in both editor views. With a non-English dictionary, words from the original line are skipped so you can translate in stages.

### White Knuckle audio

The voice library now has 604 clips. Eight Dahl recordings link directly to their dialogue, and the audio reader supports the updated game file positions. In-game voice replacement remains experimental.

## What’s new in 0.9.4

### Voice-over for White Knuckle

Open **Tools → Voice-over** or click the microphone on a linked translation. Search 604 clips by name or dialogue, listen to the original and download it as WAV. Import a 16-bit PCM WAV and compare both recordings using the shared preview volume slider.

**Keep a separate copy of your recordings.** They stay on this computer and are excluded from project backups and automatic GitHub sync. Both **Apply** and **Export mod** include every imported recording for the project, even when its subtitle is marked for review.

Voice replacement is experimental. Original playback requires matching game files. In-game replacement has not yet been verified in a running game.

### Editing improvements

- Undo with **Ctrl+Z** and redo with **Ctrl+Y** or **Ctrl+Shift+Z**. Autosave and switching between the editor and Focus mode preserve undo history for the session.
- Compare original and translated character counts in both editor views, the voice-over panel and copied line logs.

## What’s new in 0.9.3

- **Tools → Game images** supports downloading originals, importing translated PNGs and comparing both previews.
- Copy a line as a log or search for its original text on the White Knuckle Wiki from either editor view.
- Translate paginated labels once. The plugin preserves page numbers automatically.
- History groups consecutive edits for 30 seconds while local autosave still waits just one second.

## What’s new in 0.9.2

- **[Team](#working-as-a-team)** shows who last translated each line. Select a name to review that person’s work, then sync changes through a shared GitHub repository.
- **[Live diagnostics](#testing-translations-in-white-knuckle)** catches text the test plugin couldn’t replace. Jump to its entry or add it to your catalog while the game is open.
- **[Editor and export checks](#editor-shortcuts-and-checks)** bring back your last session, highlight glossary terms and flag potential problems before you share a ZIP.

## Upgrading to 0.10.2

Close Ascenso and extract the complete ZIP into a fresh folder. Your projects remain in the local data directory. Open **Tools** for review, recovery, font management and statistics. Close White Knuckle and click **Apply** once to install the updated test plugin. Click **Sync now** to generate the localized progress report in a linked repository.

The gear in the toolbar opens **Appearance and language**. **AMOLED** uses pure black surfaces and cyan highlights. **Gray** keeps neutral panels with a full-color logo, green progress indicators and colored actions. The former Classic gray theme is now **Monochrome** and keeps its saved setting.

## Getting started

1. Download the **Windows** or **Linux** ZIP from Releases and extract the entire folder. Keep the companion tools next to the executable.
2. On Windows x64, run `Ascenso.exe`. You need the WebView2 Runtime. On Linux x64, run `./Ascenso` with GTK 3 and WebKitGTK 4.1 installed. If your archive manager drops executable permissions, run `chmod +x Ascenso gh uv` first.
3. Open **Projects → New project** and choose the language you are translating into. Use a separate project for each language. The gear in the toolbar changes the editor language and theme independently.
4. Choose **Scan game folder** and select your local `White Knuckle` or `White Knuckle_Data` directory. The first scan needs an internet connection so uv can fetch Python 3.12 and UnityPy 1.25.4. You can also import JSON without scanning a game.
5. Translate a line, keeping formatting tags and placeholders intact. Press **Ctrl+Enter** to move forward and **Ctrl+F** to search. Use the glossary for recurring terms and notes for context.

## Experimental JSON workflow for other games

If you already have another game’s text in JSON or JSONL, you can use Ascenso to translate it.

1. Open **Texts** and choose **Add JSON or JSONL capture**. Ascenso looks for text in the file, including inside nested objects and arrays.
2. Translate and review the entries. Identical strings may share an entry, even when they appear under different keys.
3. Choose **Export mod → Export JSON list** to save the translated entries. Lines marked for review are included.

Keep the original file. The export is a list of translations and does not preserve the original JSON structure. You’ll need to map the translations back to the format your game expects. Game scanning, **Apply**, **Live** and the playable BepInEx package are specific to White Knuckle.

## Features and themes

Click any screenshot to open the full-size image. You can change the theme under **Appearance and language** without changing your project language.

| **Catalog** · Gray | **Focus mode** · Plum |
| --- | --- |
| [![Catalog in Gray](docs/screenshots/02-gray.png)](docs/screenshots/02-gray.png) | [![Focus mode in Plum](docs/screenshots/04-focus.png)](docs/screenshots/04-focus.png) |
| Browse categories and track translation progress. | Edit longer passages beside the original text. |

| **Spell checker** · AMOLED | **Find and replace** · Light |
| --- | --- |
| [![Spell checker in AMOLED](docs/screenshots/03-spelling.png)](docs/screenshots/03-spelling.png) | [![Find and replace in Light](docs/screenshots/06-replace.png)](docs/screenshots/06-replace.png) |
| Choose a dictionary and review suggested corrections. | Preview each change before applying a batch. |

| **Font preview** · Dark | **History** · Ocean |
| --- | --- |
| [![Font preview in Dark](docs/screenshots/05-fonts.png)](docs/screenshots/05-fonts.png) | [![History in Ocean](docs/screenshots/08-history.png)](docs/screenshots/08-history.png) |
| Check how accented letters look in a game font. | Compare saved translations and restore an earlier version. |

| **Statistics** · Amber | **Appearance and language** · Monochrome |
| --- | --- |
| [![Statistics in Amber](docs/screenshots/07-stats.png)](docs/screenshots/07-stats.png) | [![Appearance and language in Monochrome](docs/screenshots/09-themes.png)](docs/screenshots/09-themes.png) |
| Track daily progress and estimated time remaining. | Switch between eight themes and two interface languages. |

## Review tools

Open **Tools** in the sidebar. History and Font preview are also available above the translation.

- **History** restores a saved translation for the selected entry. Consecutive edits to the same translation share a 30-second history window. Local autosave still runs one second after you stop typing. Restores and batch edits create separate checkpoints.
- **Undo and redo** in the translation field with Ctrl+Z and Ctrl+Shift+Z or Ctrl+Y. Both editor views share up to 100 steps per line for the last 100 edited lines in this session. A one-second pause starts a new typing group. Autosave preserves these steps.
- **Consistency** flags differences between repeated originals, short translated terms and glossary rules. Enter one rule per line, such as `Perk = Vantagem`. Review matches in context.
- **Spelling** checks the editor, focus mode or the entire project using offline dictionaries. Turn it on per project and choose Brazilian or European Portuguese, American or British English, Spanish, French, German or Italian. Click a word for suggestions or ignore it for that language.
- **Find and replace** previews changes across categories and protects tags and variables. Uncheck unwanted changes before applying. Undo is available for the last batch during this session while those entries remain unchanged.
- **Voice-over** opens the audio library. For linked lines, click the microphone in the editor. Play or download the original, then import a 16-bit PCM WAV (mono or stereo, 8–96 kHz, up to 128 MiB). Close the game and click **Apply** to test. The plugin uses replacement clips at playback and keeps the original subtitle IDs. Audio matching is experimental and checks the installed game bank before decoding.
- **Local recordings** are stored per project in the app data folder under `voices`. They stay out of automatic GitHub sync and project backups. Keep your source recordings separately. Both local ZIP exports and published mod releases include all imported recordings, even if a subtitle is under review. Restore the original before exporting to exclude a recording.
- **Game images** lets you search for a card such as Final Girl, download its original PNG and import an edited PNG of the same dimensions (up to 128 MiB per PNG). Compare both previews or restore the original. Close the game and click **Apply** to test. Replacements travel with the project, including GitHub sync, and ship in the exported ZIP. Packed Unity textures are experimental and may change between game versions.
- **Font preview** reads local game font atlases. Try text sizes, widths, line breaks and colors without changing the translation. The preview approximates Unity rendering.
- **In-game clipping** reads the latest test session. Apply the updated test plugin with the game closed, visit translated screens and refresh the report. It flags possible overflow, and cannot detect all overlaps. Exported mods omit these checks.
- **Statistics** shows translated words, daily progress and an estimate based on recent activity on this computer.
- **Backups** keeps up to 20 compressed snapshots per project in the app data folder, before multi-entry changes and at 30-minute intervals when saving edits. Restore creates a separate project without a GitHub link.
- **Updates** checks the official GitHub release on startup unless disabled. Open the release to download and install it manually.

## Custom fonts

The **Font preview** button above a translation shows only matching game fonts for that original string. Choose between observed variants when a label appears on several screens. Unknown measurements appear as question marks. For dynamic text, apply the current test plugin with the game closed, visit the relevant screen and click **Check again**. The test plugin records local text hashes, TMP font names and box measurements for the latest session. Runtime measurements appear first. The exported plugin omits this diagnostic. The full collection remains under **Tools → Font preview**.

Open **Tools → Font preview** and select the exact game variant you want to change. **Download game font** saves the embedded source when available. A filename ending in `-rebuilt.ttf` marks an editable approximation traced from the game atlas. Spacing, outlines and kerning may differ from the original. Keep your edited source separately.

Use **Import TTF or OTF** to compile a replacement for that variant. Compare it with the original or remove it at any time. Missing characters keep the game's existing fallback. Rho continues to use unaccented symbols. The importer accepts files up to 32 MiB. Large fonts are subset to Latin characters, preview characters and text already in your translations. Reimport after adding new scripts or characters. Very large character sets may exceed atlas capacity.

**Apply** with the game closed after changing fonts. Text updates can still run live. The plugin loads compiled glyphs from `fonts.json` in its own directory and leaves game files untouched. Export includes the compiled data only for projects with custom fonts. When manually updating to a ZIP without custom fonts, remove an older `fonts.json` from that mod folder. Project backups and GitHub project sync include the compiled font data and preview. Check font redistribution permissions before sharing. Large projects may exceed the GitHub sync size limit.

## Editing long lines

Choose **Focus mode** to place the original on the left and your translation on the right. Local autosave waits one second after you stop typing. Press **Esc** to return. For formatted lines, copy the original first and translate only the words. Keep tags such as `<size=24>` and `</size>` and placeholders such as `{0}` intact. The editor flags missing or extra codes and changes to tag order.

## Similar entries

Ascenso suggests entries with at least 70% text similarity, ignoring formatting tags and placeholders. Open a suggestion to translate it separately. Each entry keeps its own translation and review status.

## Live counters

Translate `Runs: {0}` as `Tentativas: {0}`. Ascenso inserts the current number at runtime. Keep each placeholder, including repeated ones. You can change the order of indexed values where needed. For example, `Page {0}/{1}` can become `Página {0} de {1}`. Incorrect placeholders block mod export until you fix the line or flag it for review.

Older UI examples are converted when opened. Rescan the game for additional counters, then export a new ZIP and update both plugin files. The plugin matches complete formatted strings. It cannot automatically translate every dynamic string, including fragments embedded in larger messages.

## Working through a game update

Back up your project, then rescan from **Texts**. Changed entries with stable keys retain their translations and are flagged for review. Missing entries are archived. Some UI keys use the source text, so a rewrite can appear as a new line and an archived line.

Category filters help you start with menus, focus on dialogue, or find unfinished work. Progress counts translated lines, including those awaiting review. Archived entries stay out of exports. **Review later** is a reminder. Apply, Live and exports include translations awaiting review.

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

### Working as a team

[![Team panel with translator names, line counts, review flags and shares of translated lines](docs/screenshots/11-team.png)](docs/screenshots/11-team.png)

*Sample project with two translators. Older translations without a recorded name appear under Unattributed.*

Open **Team** above **Glossary** in the sidebar. Select a translator to see their entries, or select **Unattributed** for older translations without a name. The table shows each person’s line count, entries marked for review and share of translated lines. It groups identical display names together and excludes archived entries. It reflects local project credits, so sync to see recent contributions from teammates.

1. The project owner links a repository and gives teammates write access on GitHub.
2. Each translator sets a **Translator name** under **Team**, **GitHub** or in settings, then signs in with their own account. Without a name, linked projects use the signed-in username.
3. Paste the shared repository URL or `owner/repo`, select its visibility and choose **Open GitHub backup**. Use **Sync now** before starting work and when handing off a batch.

The editor shows the last translator next to each translation. Search by name to find their lines. Notes and review flags keep the existing credit. When two people change the same translation, select the wording and credit together. Names are self-reported, visible in project backups and independent of GitHub commit authorship. Earlier translations remain unattributed until edited. Use 0.9.2 or newer on all devices.

### Translation progress on GitHub

See the [Brazilian Portuguese translation of White Knuckle](https://github.com/victor-singrax/Ascenso-White-Knuckle-pt-BR#readme) for a real example of the progress report Ascenso generates, including category breakdowns and entries flagged for review.

Ascenso writes the introduction and progress labels in the translation’s target language, independently of the editor language. All 26 language presets are supported. Unknown custom languages fall back to English. Custom category names stay as written.

When you link a translation repository, Ascenso adds a progress section to its README with a percentage badge, the project name, target language, overall completion and a table for every active category. The counts match the full catalog, including entries flagged for review. Archived entries are excluded.

Ascenso refreshes the section when it uploads changes. Click **Sync now** to add it to an already linked project or retry a failed README update. Write your own introduction, credits or installation notes outside the `ascenso:progress` markers. Ascenso preserves those edits and skips the README commit when the report is unchanged.

Each repository stores a compressed snapshot at `ascenso.json.gz`. The current compressed size limit is about 1 MB. If offline, save locally and sync before moving to another computer.

## Editor shortcuts and checks

Open **Appearance and language** to turn on compact mode or change a shortcut. Select an action under **Keyboard shortcuts** and press the new combination.

| Action | Default shortcut |
| --- | --- |
| Next or previous line | `Ctrl+Enter` or `Ctrl+Shift+Enter` |
| Search | `Ctrl+F` |
| Toggle review | `Ctrl+Shift+R` |
| Toggle focus mode | `Ctrl+Shift+M` |
| Copy the original into the translation | `Ctrl+Shift+O` |
| Apply the test mod | `Ctrl+Shift+A` |

Ascenso restores the last category, search, filter, page, selection and list position per project on this device. Enter glossary terms as `source = translation` and hover a highlighted term to see its translation. **History** compares the previous and current text side by side.

Open **Export mod** to check tags, placeholders, conflicting entries, font coverage and potential clipping. Font and width estimates depend on available game assets. In-game measurements cover visited screens. The editor compares installed translations with the last ZIP saved on this device and tracks additions, edits and removals between successful GitHub publications from this device. The first export or release establishes its own baseline.

## Testing translations in White Knuckle

### Testing Toolkit in the development plugin

Press **F8** in White Knuckle to open or close the toolkit. Use a separate solo test run. The panel does not pause the game. Exported mods omit the entire toolkit.

Open a computer's perk shop before buying anything. Press **F6** to preview the loaded perk catalog on the computer itself. Hover over the first card and use **Page Down** or **Page Up** to move one perk at a time in ID order. To jump to a specific perk, open **F8 → Perks** and search by title or ID. The preview blocks purchases. **F7** or the terminal's reroll button shuffles preview cards without spending roaches. **F6** restores the original offers.

- **Items, Levels, Player** use the game's console. Enabling cheats can affect your stats and achievements. Spawn items by prefab name, click a level twice to load it, or toggle flight, noclip, invincibility, unlimited stamina and climbing anywhere. Loading levels changes the current run.
- **Player → Pause Mass rise** pauses automatic ascent for the current player. Contact can still kill you and scripted movements may still occur. Player toggles show **ON**, **OFF** or **N/A** when unavailable.
- **Menus** opens initialized menu screens in the current scene. **Text** lists possible untranslated labels. Click a result to copy its raw text.
- **F9** toggles original English and translated text locally. The next Live reload uses the editor's language selection.

- **Audio** identifies clips with subtitles, timed recordings or document transcripts. Use **Subtitles only** to focus on captions. Playing a clip keeps F8 open. Dahl's recordings use the subtitle display, and linked Cynthia transcripts open in the panel.
- **Notes** creates readable paper items from the project's note entries. Use **Apply** to read your translation in the game.
- **Perks → Give perk to player** grants the selected perk. **Player → Free perks** temporarily waives perk purchase costs. These actions require cheats in a solo test run. The preview reroll samples the loaded perk catalog, including perks the shop may never offer.

With the game closed, open **Test mode** in Ascenso to **Unapply and play without Ascenso** or **Play with F8 only**. The F8-only mode uses the original game text. Click **Apply** with the game closed to restore translation testing. Steam loads whichever plugins are enabled in the game folder.



**Live diagnostics** lists visible text that the test plugin could not replace. Click a match to edit it or add an unknown string to the catalog. Names, dynamic values and intentional English text may appear. The test plugin records up to 2,500 distinct patterns locally in `diagnostics.jsonl`, cleared when the game starts. Review any captured names before adding them to shared projects. The editor reads this log only while the panel is open.


Use **Apply** to test your own work and **Export mod** to share it with players. Both use the same rules for eligible translations.

| Feature | Apply to game | Export ZIP or publish on GitHub |
| --- | --- | --- |
| Translations, live counters and Portuguese accents | Yes | Yes |
| Imported font glyphs | Yes, on restart | Yes, on restart |
| Live diagnostics for unmatched text | Yes | No |
| Font measurements and clipping reports | Yes | No |
| Load translations | At startup and when the file changes | Once at startup |
| Live edits while playing | Yes | No |
| FileSystemWatcher | Included | Absent |
| Check the translation file every 500 ms | No | No |

1. Install BepInEx 5. Close White Knuckle before installing or updating the test plugin. If Ascenso cannot find your Steam library, choose **Export mod → Select game folder**.
2. Click **Apply** to install the test plugin and translations directly in the game folder. The test folder and DLL start with `DEV_DO_NOT_SHIP_`. Apply migrates the previous Ascenso installation with the game closed. The info button beside Apply explains both builds and opens Export mod. When replacing files, it keeps the previous versions as `plugin.bak` and `translations.json.bak`.
3. Click **Play** to launch White Knuckle through Steam.
4. Turn on **Live** to apply the current project immediately. After you stop typing for one second, Ascenso sends updated translations to the game. Switch projects or close the editor to turn Live off.

With Live off, you can still click **Apply** to refresh translations manually. The test plugin listens for file changes through `FileSystemWatcher` and refreshes loaded UI text when it receives a notification. It does not repeatedly check the file timestamp. Game process detection runs separately in the desktop editor.

**For distribution**, use the exported ZIP. Copying the plugin directly out of your test installation would also copy its development features. Players can use the exported mod without installing Ascenso.

## Exporting a playable mod

Choose **Export mod** and enter a plugin name to build a ZIP containing the plugin and ready translations. If you rename an installed plugin, remove its old folder before installing the new one. Install BepInEx 5 for White Knuckle and extract the mod ZIP into the game folder. On Linux, verify that BepInEx loads under Proton. Use one translation pack at a time. WKTranslator is not required.

[![Export mod in Dark with the plugin name and ZIP download controls](docs/screenshots/10-export.png)](docs/screenshots/10-export.png)

The experimental plugin handles exact strings and numeric templates in Unity UI and TextMeshPro. For compatible static TextMeshPro fonts, it builds missing Portuguese accents in memory from the original letters. Rho and Rho Glow reuse the unaccented symbols. Some small fonts may show faint marks. Only images with imported replacements are changed in memory. Test menus, special characters and subtitles in game before distributing a pack.

To collect missing text, start the game with the plugin installed, close it, then set `Capture = true` in `BepInEx/config/ascenso.whiteknuckle.cfg`. Play again and import `BepInEx/plugins/<plugin name>/capture.jsonl` through **Texts**. Review captures for personal information and disable capture when finished.

To publish a mod, choose an existing repository with at least one commit under **GitHub Releases**. Check its visibility and the suggested version before publishing. A separate public distribution repository lets you keep your working project private. The first suggested version is `v1.0.0`. Subsequent releases increment the patch number of the highest stable three-part version found in tags and releases.

## About

Ascenso is an independent fan project. It is not affiliated with the developers or publisher of White Knuckle. You need your own installation to scan the game. The editor uses Tauri, React, SQLite and UnityPy. Release packages include GitHub CLI and uv with their license notices.

### AI assistance in the app code

I used OpenAI Codex to help write, debug and test Ascenso’s code. I credit Codex as a co-author of the code I developed with it, including contributions from the earliest releases.
