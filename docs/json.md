# JSON workflow for other games

[Back to Ascenso](../README.md)

## Experimental JSON workflow for other games

If you already have another game’s text in JSON or JSONL, you can use Ascenso to translate it.

1. Open **Texts** and choose **Add JSON or JSONL capture**. Ascenso looks for text in the file, including inside nested objects and arrays.
2. Translate and review the entries. Identical strings may share an entry, even when they appear under different keys.
3. Choose **Export mod → Export JSON list** to save the translated entries. Lines marked for review are included.

Keep the original file. The export is a list of translations and does not preserve the original JSON structure. You’ll need to map the translations back to the format your game expects. Game scanning, **Apply**, **Live** and the playable BepInEx package are specific to White Knuckle.
