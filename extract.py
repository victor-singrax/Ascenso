"""Read-only catalog for White Knuckle. Print a JSON array on stdout."""
import json
import re
import struct
import sys
from pathlib import Path

import UnityPy


RULES = json.loads(Path(__file__).with_name("catalog.json").read_text(encoding="utf-8"))
EXCLUDED = re.compile("|".join(RULES["exclude"]), re.I)


def player_text(value, category):
    label = " ".join(re.sub(r"<[^>]+>", " ", value).split())
    if category == "Modos" and re.search(r" (?:test|playtest)$", label, re.I):
        return False
    return not EXCLUDED.search(label)


GROUPS = {
    "Perk": "Vantagens",
    "AchievementCollection": "Conquistas",
    "ProgressionUnlock": "Desbloqueios",
    "TipList": "Dicas",
    "M_Gamemode": "Modos",
    "GamemodeSetting": "Modos",
    "Item_Object": "Itens",
    "Trinket": "Amuletos",
    "M_Subregion": "Regiões",
    "M_Region": "Regiões",
    "M_Level": "Fases",
    "M_GenerationBranch": "Fases",
    "FacilityUpgrade": "Melhorias",
    "Cosmetic_Item": "Cosméticos",
    "Cosmetic_HandItem": "Cosméticos",
    "OS_Tooltip": "QuietOS",
    "OS_FileDataAsset": "QuietOS",
    "OS_DiskData": "QuietOS",
    "UT_ScrawlEffect": "Mensagens",
    "UT_ZoneTitler": "Regiões",
    "UT_ObjectiveController": "Objetivos",
    "ControlSettingBinder": "Controles",
    "Text": "Interface clássica",
    "UT_HoverInfo": "Interações",
    "CH_ChallengeCounter": "Desafios",
    "CH_RoachCollector": "Desafios",
    "App_SolarKnight_Upgrade": "Solar Knight",
    "ItemPrinterRecipe": "Impressora de itens",
    "UT_BadgeGiver": "Recompensas",
    "BuffContainer_Holder": "Anúncios de loja",
    "ENV_PopupAd_Template": "Anúncios de loja",
    "ContextMenu": "QuietOS",
    "Item_Object_Flashlight": "Itens",
    "UI_GamemodeText": "Modos",
}


# Some components mix player-facing strings with event and object names.
SPECIAL = {
    "Sequence_Core_Eraser": "Núcleo",
    "DEN_EngravedDoor": "Portas gravadas",
    "SessionEvent": "Eventos",
    "SpawnTable": "Registros de armazenamento",
    "UT_TriggerZone": "Objetivos",
    "UT_RoachTextCounter": "Contadores",
    "UT_StatText": "Estatísticas",
    "TextAnimator_TMP": "Mensagens animadas",
}


def special_text(script, text):
    if script in ("DEN_EngravedDoor", "Sequence_Core_Eraser"):
        return text.isupper() and " " in text and "_" not in text
    if script == "SessionEvent":
        return text.startswith(("<color=", "<font=", "<shake>"))
    if script == "SpawnTable":
        return text.startswith("text:")
    if script == "UT_TriggerZone":
        return "OBJECTIVES:" in text
    if script == "UT_RoachTextCounter":
        return "{runRoaches}" in text and ":" in text
    if script == "UT_StatText":
        return text != "Run Playtime: " and text.rstrip().endswith(":") and text[0].isupper()
    if script == "TextAnimator_TMP":
        return visible(text) and (" " in text or text.isupper()) and not re.search(
            r"^(?:bounce|wave|offset|wiggle|shake|shimmer) a=|^A[DW]+$|;|New Text|Assembly|UnityEngine", text
        )
    return False


def visible(text):
    """Heuristic for text candidates, excluding serialized IDs and Unity callbacks."""
    if not text or len(text) > 20000 or not re.search("[A-Za-z]{2}", text):
        return False
    if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]|Assembly-CSharp|UnityEngine\.|System\.|[a-zA-Z]_[a-zA-Z0-9]|^\w+Flag:", text):
        return False
    stripped = text.strip()
    return bool(re.fullmatch(r"[A-Z][a-z]{1,30}|[A-Z]{2,24}", stripped)
                or re.search(r"[a-zA-Z][ ,.!?\n]|<[a-zA-Z]+[=>]|\{[0-9]", stripped))


def asset_strings(data):
    # Unity serializes UTF-8 strings after an aligned 32-bit byte length.
    for match in re.finditer(rb"(?=..\x00\x00[\x09\x0a\x0d\x20-\x7e])", data, re.S):
        pos = match.start()
        if pos < 28 or pos % 4:
            continue
        n = struct.unpack_from("<I", data, pos)[0]
        if not 2 <= n <= min(20000, len(data)-pos-4):
            continue
        raw = data[pos+4:pos+4+n]
        if b"\0" in raw:
            continue
        try:
            text = raw.decode()
        except UnicodeDecodeError:
            continue
        if text.strip():
            yield text


def fingerprint(text):
    value = 2166136261
    for byte in text.encode("utf-8"):
        value = ((value ^ byte) * 16777619) & 0xffffffff
    return format(value, "x")


OPTIONAL_KEYS = frozenset(RULES.get("unconfirmedKeys", []))
OPTIONAL = frozenset(RULES.get("unconfirmed", []))

def literals(path):
    """Read the CLI user-string heap without running game code."""
    if not path.is_file():
        return
    data = path.read_bytes()
    base = data.find(b"BSJB")
    stream = data.find(b"#US\0", base, base+1024)
    if base < 0 or stream < base+8:
        return
    offset, size = struct.unpack_from("<II", data, stream-8)
    i, end = base+offset+1, base+offset+size
    if end > len(data):
        return
    while i < end:
        first = data[i]
        count = 1 if first < 128 else 2 if first < 192 else 4
        if i+count > end:
            break
        n = int.from_bytes(data[i:i+count], "big") & {1:127, 2:16383, 4:536870911}[count]
        i += count
        if n > end-i:
            break
        raw = data[i:i+n]
        i += n
        if n < 5 or n%2 == 0:
            continue
        try:
            text = raw[:-1].decode("utf-16-le")
        except UnicodeDecodeError:
            continue
        if fingerprint(text) in RULES["literals"] or fingerprint(text) in OPTIONAL:
            yield text


def extract(root):
    root = Path(root)
    if root.name != "White Knuckle_Data":
        root /= "White Knuckle_Data"
    if not (root / "globalgamemanagers.assets").is_file():
        raise ValueError("Selecione a pasta White Knuckle da Steam.")
    metadata = UnityPy.load(str(root / "globalgamemanagers.assets"))
    scripts = {o.path_id: o.read().m_ClassName for o in metadata.objects if o.type.name == "MonoScript"}
    extra = {}
    rows = []
    ui = {}
    # Logbook tab labels are combined with pagination at runtime.
    generated = {name + " ({0}/{1})": "Desbloqueios" for name in ("Perks", "Challenges", "Gamemodes")}
    sources = set()

    generated["CLIMBED {0} METERS"] = "Estatísticas"
    generated.update({key: "Amuletos" for key in ("Binding", "Locked Binding", "Locked Trinket")})
    contexts = {}
    def add(key, group, value, context=None):
        if isinstance(value, str) and value.strip() and (player_text(value, group) or fingerprint(key) in OPTIONAL_KEYS or (key.startswith("ui/literal/") and fingerprint(value) in OPTIONAL)):
            rows.append(dict(key=key, group=group, source=value))
            if context:
                rows[-1]["context"] = context
            sources.add(value)

    for file in sorted([*root.glob("level[0-9]*"), *root.glob("sharedassets*.assets"), root / "resources.assets"]):
        if file.suffix not in ("", ".assets"):
            continue
        assets = UnityPy.load(str(file))
        for obj in assets.objects:
            if obj.type.name == "TextAsset":
                asset = obj.read()
                text = asset.m_Script
                name = asset.m_Name
                if name.startswith(("wklr_", "habmisc_", "nestmisc_")):
                    add("doc/" + name, "Documentos", text, f"{file.name} · {name}")
                elif '"lines"' in text[:250]:
                    try:
                        table = json.loads(text)
                    except ValueError:
                        continue
                    if isinstance(table, dict) and isinstance(table.get("lines"), dict):
                        for key, value in table["lines"].items():
                            add("table/" + name + "/" + key, table.get("id", name), value, f"{file.name} · {name} · {key}")
            if obj.type.name != "MonoBehaviour":
                continue
            data = obj.get_raw_data()
            if len(data) < 32:
                continue
            script = scripts.get(struct.unpack_from("<q", data, 20)[0])
            if script == "ColorSetting":
                fields = list(asset_strings(data))
                if len(fields) == 2 and fields[0].startswith("WKColor_"):
                    generated["Shimmer Color\n<color=grey>" + fields[1] + " ({0}/{1})"] = "Configurações"
            if script == "ProgressionUnlock":
                # In this build the final fields are the log title, hint and progress unit.
                fields = list(asset_strings(data))
                if len(fields) >= 6 and fields[0].startswith("unlock_"):
                    title, hint, unit = fields[-3:]
                    if all(re.fullmatch(r"[^_\x00-\x08]{1,256}", x) for x in (title, hint, unit)):
                        for label, detail in (
                            (title.upper(), "Unlocked"),
                            ("REDACTED", hint),
                            ("REDACTED", "Progress: {0}/{1} " + unit),
                        ):
                            generated[f"<size=20>{label}</size>\n<color=grey>{detail}</color>"] = "Desbloqueios"
            if script in GROUPS or script in SPECIAL:
                strings = list(asset_strings(data))
                owner = strings[0][:96] if strings and re.fullmatch(r"[\w. -]+", strings[0]) else ""
                for text in strings:
                    if text and len(text) > 1:
                        contexts.setdefault(text, f"{file.name} · {script} #{obj.path_id} · {owner}".rstrip(" ·"))
                    if script in SPECIAL:
                        if special_text(script, text):
                            extra.setdefault(text, SPECIAL[script])
                    elif (script == "ItemPrinterRecipe" and re.fullmatch(r"[0-9]+mm Ammo", text)) or visible(text) or (
                        script == "Perk" and text.startswith(("(+)", "(-)", "[@"))
                    ) or (
                        script in ("Text", "ControlSettingBinder")
                        and re.fullmatch(r"(Hand|Drop|Pocket)-(Left|Right|Swap)", text)
                    ):
                        extra.setdefault(text, GROUPS[script])
            if script not in ("TextMeshProUGUI", "TextMeshPro", "Text"):
                continue
            # Unity serialized field offsets for the supported game build.
            offset = 116 if script == "Text" else 88
            if len(data) < offset + 4:
                continue
            size = struct.unpack_from("<I", data, offset)[0]
            start = offset + 4
            if not 0 < size <= len(data) - start:
                continue
            try:
                value = data[start:start + size].decode()
            except UnicodeError:
                continue
            if "\0" not in value and re.search("[a-zA-Z]{2}", value):
                ui.setdefault(value, file.name)
                contexts.setdefault(value, f"{file.name} · {script} #{obj.path_id}")
    # Mode tabs and vertical headings are populated at runtime. Preserve legacy UI keys.
    for title in ("TRAINING", "ENDLESS", "AUTUMN", "WINTER", "Events"):
        ui.setdefault(title, "level2")
    for text, location in ui.items():
        if text not in sources:
            add("ui/" + text, "Interface · " + location, text, contexts.get(text))
    for text, category in extra.items():
        # Keep the legacy key so an existing translation survives a rescan.
        original = text
        if category in ("Itens", "Registros de armazenamento") and text.startswith("text:"):
            original = text[5:]
            if category == "Itens":
                category = "Bilhetes"
        if original not in sources and original.strip():
            add("ui/field/" + text, category, original, contexts.get(text))
    for path in sorted((root / "Mods" / "Cosmetics").rglob("cosmetic-handitem-settings.json")):
        try:
            item = json.loads(path.read_text(encoding="utf-8-sig"))
        except (ValueError, OSError):
            continue
        if not isinstance(item, dict):
            continue
        for field in ("cosmeticName", "description"):
            text = item.get(field)
            if isinstance(text, str) and text not in sources:
                add("ui/cosmetic/" + path.parent.name + "/" + field, "Cosméticos", text, str(path.relative_to(root)))
    for text in literals(root / "Managed" / "Assembly-CSharp.dll"):
        if text not in sources:
            add("ui/literal/" + text, RULES["literals"].get(fingerprint(text), "Não confirmadas"), text)
    for text, group in generated.items():
        if text not in sources:
            add("ui/generated/" + text, group, text)
    if not rows:
        raise ValueError("Nenhum texto encontrado.")
    print(json.dumps(rows, ensure_ascii=True))


if __name__ == "__main__":
    extract(sys.argv[1])
