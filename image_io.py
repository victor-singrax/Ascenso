"""Return original PNG data for a local cosmetic or a named Unity texture."""
import base64, io, pathlib, sys

def read(root, key):
    import UnityPy
    file, slot, name = key.split(":", 2)
    if file not in {"resources.assets", "sharedassets2.assets", "sharedassets3.assets", "sharedassets4.assets", "sharedassets1.assets", "sharedassets0.assets"}:
        raise ValueError("Invalid file")
    env = UnityPy.load(str(root / file))
    env.path = str(root)
    for obj in env.objects:
        if obj.assets_file.name == file and obj.type.name == "Texture2D" and obj.path_id == int(slot):
            texture = obj.read()
            if texture.m_Name == name:
                data = io.BytesIO()
                texture.image.save(data, format="PNG")
                return data.getvalue()
    raise ValueError("Texture missing or game updated")

if __name__ == "__main__":
    print(base64.b64encode(read(pathlib.Path(sys.argv[1]), sys.argv[2])).decode())
