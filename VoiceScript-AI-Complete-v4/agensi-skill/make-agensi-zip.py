from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
out = root.parent / "VoiceScript-AI-Agensi-Upload.zip"
with ZipFile(out, "w", ZIP_DEFLATED) as archive:
    for path in root.rglob("*"):
        if path.is_file() and path.name != Path(__file__).name and "__pycache__" not in path.parts:
            archive.write(path, path.relative_to(root))
print(f"Created {out}")
