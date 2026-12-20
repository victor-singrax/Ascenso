# Ascenso

**Translate White Knuckle while you play.** Ascenso is a translation editor for Windows and Linux. I built it to make translating White Knuckle into Brazilian Portuguese easier, with a way to check each edit in the running game.

[Download Ascenso](https://github.com/victor-singrax/Ascenso/releases/latest) · [Release notes](https://github.com/victor-singrax/Ascenso/releases) · [Screenshots](docs/screenshots.md) · [Report an issue](https://github.com/victor-singrax/Ascenso/issues)

## Live editing

[![White Knuckle on the left updates as menu labels are edited in Ascenso on the right](docs/live-editing.gif)](docs/live-editing.gif)

Keep White Knuckle open, edit a line, and see it update in place. Try different wording and check whether it fits before exporting your mod.

## Main features

- **Translation editor** with categories, Focus mode, variants, glossary, spelling, history and CSV import and export.
- **In-game testing** with F8 tools for checking subtitles, paper notes and perks, plus F9 to compare the original and translated text.
- **Visual and audio localization** with game texture previews, PNG replacements, custom fonts and experimental voice-over.
- **GitHub collaboration** with sync, translator attribution and a progress report for your translation repository.
- **Mod export** as a standard BepInEx ZIP or a [Thunderstore package](docs/editor.md#export-for-thunderstore). Players can switch included variants in the main menu without installing Ascenso.

## Getting started

1. Download the ZIP for **Windows** or **Linux**, extract the whole folder and open Ascenso. See the [setup guide](docs/editor.md#getting-started) for system requirements.
2. Go to **Projects → New project**, choose the translation language and scan your local White Knuckle folder.
3. With **BepInEx 5** installed and the game closed, click **Apply**. Open White Knuckle, enable **Live** and edit a line to preview it in game.
4. Use **Export mod** to package the translation for players.

For future updates, choose **Update now** in the notification or under **Tools → Updates**. Ascenso verifies the download and restarts automatically.

## Guides

- [Editor, review tools, variants and CSV](docs/editor.md)
- [White Knuckle setup, F8 testing, diagnostics and mod export](docs/white-knuckle.md)
- [Game images, custom fonts and voice-over](docs/media.md)
- [Backups, GitHub sync and teamwork](docs/collaboration.md)
- [Experimental JSON workflow for other games](docs/json.md)
- [Screenshots and themes](docs/screenshots.md) · [Build from source](BUILD.md)

See the [Brazilian Portuguese translation project](https://github.com/victor-singrax/Ascenso-White-Knuckle-pt-BR#readme) for an example of a translation built with Ascenso.

## About

Ascenso is an independent fan project. It is not affiliated with the developers or publisher of White Knuckle. You need your own installation to scan the game. The editor uses Tauri, React, SQLite and UnityPy. Release packages include GitHub CLI and uv with their license notices.

### AI assistance in the app code

I used OpenAI Codex to help write, debug and test Ascenso’s code.
