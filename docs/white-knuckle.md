# Testing and exporting White Knuckle mods

[Back to Ascenso](../README.md)

## Testing translations in White Knuckle

### Testing Toolkit in the development plugin

Press **F8** in White Knuckle to open or close the toolkit. Use a separate solo test run. The panel does not pause the game. Exported mods omit the entire toolkit.

Open a computer's perk shop before buying anything. Press **F6** to preview the loaded perk catalog on the computer itself. Hover over the first card and use **Page Down** or **Page Up** to move one perk at a time in ID order. To jump to a specific perk, open **F8 → Perks** and search by title or ID. The preview blocks purchases. **F7** or the terminal's reroll button shuffles preview cards without spending roaches. **F6** restores the original offers.

- **Items, Levels, Player** use the game's console. Enabling cheats can affect your stats and achievements. Spawn items by prefab name, click a level twice to load it, or toggle flight, noclip, invincibility, unlimited stamina and climbing anywhere. Loading levels changes the current run.
- **Player → Pause Mass rise** pauses automatic ascent for the current player. Contact can still kill you and scripted movements may still occur. Player toggles show **ON**, **OFF** or **N/A** when unavailable.
- **Menus** opens initialized menu screens in the current scene. **Text** lists possible untranslated labels. Click a result to copy its raw text.
- **F9** toggles original English and translated text locally. The next Live reload uses the editor's language selection. The translation plugin preserves the original display time of corresponding subtitle segments, including the game’s timing adjustments.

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

[![Export mod in Dark with the plugin name and ZIP download controls](screenshots/10-export.png)](screenshots/10-export.png)

The experimental plugin handles exact strings and numeric templates in Unity UI and TextMeshPro. For compatible static TextMeshPro fonts, it builds missing Portuguese accents in memory from the original letters. Rho and Rho Glow reuse the unaccented symbols. Some small fonts may show faint marks. Only images with imported replacements are changed in memory. Test menus, special characters and subtitles in game before distributing a pack.

To collect missing text, start the game with the plugin installed, close it, then set `Capture = true` in `BepInEx/config/ascenso.whiteknuckle.cfg`. Play again and import `BepInEx/plugins/<plugin name>/capture.jsonl` through **Texts**. Review captures for personal information and disable capture when finished.

To publish a mod, choose an existing repository with at least one commit under **GitHub Releases**. Check its visibility and the suggested version before publishing. A separate public distribution repository lets you keep your working project private. The first suggested version is `v1.0.0`. Subsequent releases increment the patch number of the highest stable three-part version found in tags and releases.
