"""Decode one White Knuckle clip, resolving moved clips from Unity metadata."""
import base64
import hashlib
import json
import pathlib
import sys
import tempfile

import fmod_toolkit


def fingerprint(path):
    stat = path.stat()
    return [str(path), stat.st_size, stat.st_mtime_ns]


def bank_index(bank, cache_dir):

    assets = bank.with_suffix(".assets")
    stamp = [fingerprint(assets), fingerprint(bank)]
    cache = cache_dir / (bank.stem + "-voices-v1.json")
    try:
        saved = json.loads(cache.read_bytes())
        if saved["stamp"] == stamp and isinstance(saved["clips"], dict):
            return saved["clips"]
    except (OSError, ValueError, KeyError, TypeError):
        pass

    import UnityPy
    clips = {}
    with assets.open("rb") as stream:
        for obj in UnityPy.load(stream).objects:
            if obj.type.name != "AudioClip":
                continue
            clip = obj.read()
            resource = clip.m_Resource
            if not resource or resource.m_Source != bank.name:
                continue
            # Never guess between different clips with the same name.
            spec = [resource.m_Offset, resource.m_Size, clip.m_Channels, clip.m_Frequency]
            clips[clip.m_Name] = spec if clip.m_Name not in clips else None

    try:
        cache_dir.mkdir(parents=True, exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=cache_dir, delete=False) as tmp:
            tmp.write(json.dumps(dict(stamp=stamp, clips=clips)).encode())
        pathlib.Path(tmp.name).replace(cache)
    except OSError:
        pass  # Playback also works with a read-only cache.
    return clips


def decode(root, spec, key, cache_dir):
    file, offset, length, channels, rate, _, checksum, *previous_offsets = spec
    bank = root / file
    with bank.open("rb") as stream:
        for position in (offset, *previous_offsets):
            stream.seek(position)
            raw = stream.read(length)
            if hashlib.sha256(raw).hexdigest() == checksum:
                break
        else:
            current = bank_index(bank, cache_dir).get(key)
            if not current:
                raise ValueError(f"Could not identify {key} in {file}")
            position, length, channels, rate = current
            if not (0 <= position and 0 < length <= 128 * 1024 * 1024
                    and position + length <= bank.stat().st_size):
                raise ValueError(f"Invalid audio range for {key}")
            stream.seek(position)
            raw = stream.read(length)
            if len(raw) != length or not raw.startswith(b"FSB5"):
                raise ValueError(f"Invalid audio data for {key}")
    samples = fmod_toolkit.raw_to_wav(raw, "voice", channels, rate)
    return next(iter(samples.values()))


if __name__ == "__main__":
    try:
        wav = decode(pathlib.Path(sys.argv[1]), json.loads(sys.argv[2]),
                     sys.argv[3], pathlib.Path(sys.argv[4]))
    except Exception as error:
        sys.exit(str(error))
    print(base64.b64encode(wav).decode())
