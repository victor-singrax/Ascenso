# Editing a translation

[Back to Ascenso](../README.md)

## Getting started

1. Download the **Windows** or **Linux** ZIP from Releases and extract the entire folder. Keep the companion tools next to the executable.
2. On Windows x64, run `Ascenso.exe`. You need the WebView2 Runtime. On Linux x64, run `./Ascenso` with GTK 3 and WebKitGTK 4.1 installed. If your archive manager drops executable permissions, run `chmod +x Ascenso gh uv` first.
3. Open **Projects → New project** and choose the language you are translating into. Use a separate project for each language. The gear in the toolbar changes the editor language and theme independently.
4. Choose **Scan game folder** and select your local `White Knuckle` or `White Knuckle_Data` directory. The first scan needs an internet connection so uv can fetch Python 3.12 and UnityPy 1.25.4. You can also import JSON without scanning a game.
5. Translate a line, keeping formatting tags and placeholders intact. Press **Ctrl+Enter** to move forward and **Ctrl+F** to search. Use the glossary for recurring terms and notes for context.

## Translation variants

Use **+ New variant** next to **Live** to create an alternate translation. Each line follows the base translation until you edit it in that variant. Restore a line to resume following the base. The selection applies to editing, Live, Apply and export.

Open **Tools → Variants** to compare two versions side by side, rename variants or manage the base translation.

## CSV import and export

Open **Tools → CSV** to export the whole catalog or the current category, including untranslated entries. Edit the base translation column and import the CSV to preview the changes. Empty cells keep existing translations. Enable the overwrite option to replace translations that already exist.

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

## Review tools

Open **Tools** in the sidebar. History and Font preview are also available above the translation.

- **History** restores a saved translation for the selected entry. Consecutive edits to the same translation share a 30-second history window. Local autosave still runs one second after you stop typing. Restores and batch edits create separate checkpoints.
- **Undo and redo** in the translation field with Ctrl+Z and Ctrl+Shift+Z or Ctrl+Y. Both editor views share up to 100 steps per line for the last 100 edited lines in this session. A one-second pause starts a new typing group. Autosave preserves these steps.
- **Consistency** flags differences between repeated originals, short translated terms and glossary rules. Enter one rule per line, such as `Perk = Vantagem`. Review matches in context.
- **Spelling** checks the editor, focus mode or the entire project using offline dictionaries. Turn it on per project and choose Brazilian or European Portuguese, American or British English, Spanish, French, German or Italian. Click a word for suggestions or ignore it for that language.
- **Find and replace** previews changes across categories and protects tags and variables. Uncheck unwanted changes before applying. Undo is available for the last batch during this session while those entries remain unchanged.
- **Font preview** reads local game font atlases. Try text sizes, widths, line breaks and colors without changing the translation. The preview approximates Unity rendering.
- **In-game clipping** reads the latest test session. Apply the updated test plugin with the game closed, visit translated screens and refresh the report. It flags possible overflow, and cannot detect all overlaps. Exported mods omit these checks.
- **Statistics** shows translated words, daily progress and an estimate based on recent activity on this computer.
- **Backups** keeps up to 20 compressed snapshots per project in the app data folder, before multi-entry changes and at 30-minute intervals when saving edits. Restore creates a separate project without a GitHub link.
- **Updates** checks the official GitHub release on startup unless disabled. Choose **Update now** from the notice or the Updates tab to save pending work, verify the platform ZIP against the SHA-256 digest from GitHub, install it and restart. Keep the extracted folder writable. You can also open the release for manual installation.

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

### In-game variant selector

In **Export mod**, enable **Bundle all variants in one mod**. Pick a default with the radio buttons, edit the display names and optionally upload a PNG icon per choice (up to 512 × 512 and 256 KiB). These export settings are local to this project on this device. The ZIP contains one plugin and a variants.json file with the differences between editions. Shared voices, images and fonts are included once.

Click the current variant beside the mod logo to cycle through choices. The plugin remembers the selection and refreshes loaded text immediately. Restarting is recommended for content cached by the game. Close the game before enabling or disabling the selector in a test installation. The standalone F8 toolkit does not load translations.

### Export for Thunderstore

Expand **Thunderstore** in the mod export dialog. Choose a 256 × 256 PNG and enter the package name, version, short description, Markdown README, dependencies and optional website. Ascenso saves these settings locally per project.

**Export Thunderstore ZIP** adds `manifest.json`, `README.md` and `icon.png` at the archive root alongside the usual mod files. Upload the ZIP manually on Thunderstore. The regular ZIP export remains available.
