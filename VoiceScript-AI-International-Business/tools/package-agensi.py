from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile
root = Path(__file__).resolve().parents[1]
skill = root / 'agensi-skill'
out = root / 'dist' / 'VoiceScript-AI-Agensi-Skill.zip'
out.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
    for path in sorted(skill.rglob('*')):
        if path.is_file():
            archive.write(path, path.relative_to(skill).as_posix())
print(out)
