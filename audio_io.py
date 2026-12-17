"""Decode one verified White Knuckle clip without loading the entire Unity bank."""
import base64, hashlib, json, pathlib, sys
import fmod_toolkit

def decode(root, spec):
    file, offset, length, channels, rate, _, checksum = spec
    with (root / file).open("rb") as stream:
        stream.seek(offset)
        raw = stream.read(length)
    if hashlib.sha256(raw).hexdigest() != checksum:
        raise ValueError("Audio bank differs from the supported game build")
    samples = fmod_toolkit.raw_to_wav(raw, "voice", channels, rate)
    return next(iter(samples.values()))

if __name__ == "__main__":
    print(base64.b64encode(decode(pathlib.Path(sys.argv[1]), json.loads(sys.argv[2]))).decode())
