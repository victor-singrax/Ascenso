# Images, fonts and voice-over

[Back to Ascenso](../README.md)

## Game images and textures

Open **Tools → Game images** to find menus, cosmetic cards, signs, posters and other textures. Search by name or use **Scene text** to find reviewed textures with writing in the game world. Open a preview in **Full screen** to inspect fine lettering with the magnifier.

Download the original PNG and import an edited copy with the same dimensions. Close the game and use **Apply** to test the replacement. **Export mod** packages it with your translation. The app caches the texture list locally. Use **Rescan** after updating the game.

### Mod logo on the main menu

Open **Tools → Game images → Mod logo on the main menu**. Import a PNG up to 2048 pixels per side and 4 MiB, and optionally save an HTTP or HTTPS link for the logo. A transparent PNG works well over the game background.

The mod logo and the Ascenso icon appear to the left of Discord. Hovering highlights each logo independently. The Ascenso icon opens the project on GitHub. **Apply** with the game closed to test, or use **Export mod** to include the logo and link in the ZIP.

## Custom fonts

The **Font preview** button above a translation shows only matching game fonts for that original string. Choose between observed variants when a label appears on several screens. Unknown measurements appear as question marks. For dynamic text, apply the current test plugin with the game closed, visit the relevant screen and click **Check again**. The test plugin records local text hashes, TMP font names and box measurements for the latest session. Runtime measurements appear first. The exported plugin omits this diagnostic. The full collection remains under **Tools → Font preview**.

Open **Tools → Font preview** and select the exact game variant you want to change. **Download game font** saves the embedded source when available. A filename ending in `-rebuilt.ttf` marks an editable approximation traced from the game atlas. Spacing, outlines and kerning may differ from the original. Keep your edited source separately.

Use **Import TTF or OTF** to compile a replacement for that variant. Compare it with the original or remove it at any time. Missing characters keep the game's existing fallback. Rho continues to use unaccented symbols. The importer accepts files up to 32 MiB. Large fonts are subset to Latin characters, preview characters and text already in your translations. Reimport after adding new scripts or characters. Very large character sets may exceed atlas capacity.

**Apply** with the game closed after changing fonts. Text updates can still run live. The plugin loads compiled glyphs from `fonts.json` in its own directory and leaves game files untouched. Export includes the compiled data only for projects with custom fonts. When manually updating to a ZIP without custom fonts, remove an older `fonts.json` from that mod folder. Project backups and GitHub project sync include the compiled font data and preview. Check font redistribution permissions before sharing. Large projects may exceed the GitHub sync size limit.

## Voice-over

- **Voice-over** opens the audio library, including linked White Knuckle announcements, recordings and document transcripts. For linked lines, click the microphone in the editor. Play or download the original, then import a 16-bit PCM WAV (mono or stereo, 8–96 kHz, up to 128 MiB). Close the game and click **Apply** to test. The plugin uses replacement clips at playback and keeps the original subtitle IDs. Audio matching is experimental and checks the installed game bank before decoding.
- **Local recordings** are stored per project in the app data folder under `voices`. They stay out of automatic GitHub sync and project backups. Keep your source recordings separately. Both local ZIP exports and published mod releases include all imported recordings, even if a subtitle is under review. Restore the original before exporting to exclude a recording.
