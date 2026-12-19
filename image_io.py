"""Inventory local Unity 2D textures and standalone game images."""
import base64
import io
import json
import pathlib
import re
import sys
import struct

import UnityPy
from PIL import Image
from UnityPy.enums import TextureFormat

def containers(root):
    for file in sorted(root.iterdir()):
        if file.suffix == ".assets" or re.fullmatch(r"level\d+", file.name):
            yield file
    for file in (root / "Resources").glob("unity*"):
        yield file

def textures(file):
    with file.open("rb") as stream:
        env = UnityPy.load(stream)
        env.path = str(file.parent)
        for obj in env.objects:
            if obj.type.name == "Texture2D":
                yield obj

def scan(root):
    entries = []
    errors = []
    for file in containers(root):
        path = file.relative_to(root).as_posix()
        if not file.resolve().is_relative_to(root):
            continue
        try:
            for obj in textures(file):
                try:
                    tex = obj.read()
                    key = f"{path}:{obj.path_id}:{tex.m_Name}"
                    fmt = TextureFormat._value2member_map_.get(tex.m_TextureFormat)
                    entries.append(dict(key=key, name=tex.m_Name or f"#{obj.path_id}",
                        width=tex.m_Width, height=tex.m_Height,
                        format=fmt.name if fmt else str(tex.m_TextureFormat),
                        mipmaps=tex.m_MipCount, size=tex.m_CompleteImageSize,
                        readable=tex.m_IsReadable))
                except Exception as exc:
                    errors.append(f"{path}:{obj.path_id}: {exc}")
        except Exception as exc:
            errors.append(f"{path}: {exc}")
    for file in sorted(root.rglob("*")):
        if file.suffix.lower() not in (".png", ".jpg", ".jpeg", ".bmp", ".tga", ".webp", ".dds", ".gif"):
            continue
        if not file.resolve().is_relative_to(root):
            continue
        key = file.relative_to(root).as_posix()
        try:
            with Image.open(file) as im:
                entries.append(dict(key=key, name=file.stem, width=im.width, height=im.height,
                    format=f"{im.format} · {im.mode}", size=file.stat().st_size))
        except Exception as exc:
            errors.append(f"{key}: {exc}")
    return dict(entries=entries, errors=errors)

def decoded(texture):
    # UnityPy 1.25.4 fails on HDR values outside the PNG channel range.
    fmt = texture.m_TextureFormat
    if fmt not in (TextureFormat.RGBAHalf, TextureFormat.RGB9e5Float):
        return texture.image
    width, height = texture.m_Width, texture.m_Height
    raw = texture.get_image_data()
    def channel(x):
        return 0 if not x > 0 else 255 if x >= 1 else round(x * 255)
    if fmt == TextureFormat.RGBAHalf:
        pixels = struct.iter_unpack("<eeee", memoryview(raw)[:width * height * 8])
        data = bytes(channel(c) for pixel in pixels for c in pixel)
        mode = "RGBA"
    else:
        words = struct.iter_unpack("<I", memoryview(raw)[:width * height * 4])
        scales = [2.0 ** (i - 24) for i in range(32)]
        data = bytes(channel(((word >> shift) & 511) * scales[word >> 27])
                     for word, in words for shift in (0, 9, 18))
        mode = "RGB"
    return Image.frombytes(mode, (width, height), data).transpose(Image.Transpose.FLIP_TOP_BOTTOM)

def read(root, key):
    path, sep, remainder = key.partition(":")
    file = (root / path).resolve()
    if not file.is_relative_to(root):
        raise ValueError("Invalid path")
    data = io.BytesIO()
    if not sep:
        if file.suffix.lower() not in (".png", ".jpg", ".jpeg", ".bmp", ".tga", ".webp", ".dds", ".gif"):
            raise ValueError("Invalid image")
        with Image.open(file) as im:
            im.convert("RGBA").save(data, format="PNG")
        return data.getvalue()
    if file not in containers(root):
        raise ValueError("Invalid container")
    slot, name = remainder.split(":", 1)
    for obj in textures(file):
        if obj.path_id == int(slot):
            texture = obj.read()
            if texture.m_Name == name:
                decoded(texture).save(data, format="PNG")
                return data.getvalue()
    raise ValueError("Texture missing or game updated")

if __name__ == "__main__":
    root = pathlib.Path(sys.argv[1]).resolve()
    if len(sys.argv) == 2:
        print(json.dumps(scan(root)))
    else:
        print(base64.b64encode(read(root, sys.argv[2])).decode())
