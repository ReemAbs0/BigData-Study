"""Extract notes and embedded images from course Office files for review."""
import re
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parent
out = root / "embedded-review"
out.mkdir(exist_ok=True)
for source in (root / ".work").iterdir():
    if source.suffix.lower() not in (".docx", ".pptx"):
        continue
    with zipfile.ZipFile(source) as archive:
        names = archive.namelist()
        notes = [n for n in names if re.fullmatch(r"ppt/notesSlides/notesSlide\d+\.xml", n)
                 or n in ("word/footnotes.xml", "word/endnotes.xml", "word/comments.xml")]
        notes.sort(key=lambda n: int(re.search(r"(\d+)\.xml", n).group(1)) if re.search(r"(\d+)\.xml", n) else 0)
        parts = []
        for name in notes:
            tree = ET.fromstring(archive.read(name))
            text = []
            for paragraph in tree.iter():
                if paragraph.tag.rsplit("}", 1)[-1] == "p":
                    text.append("".join(t.text or "" for t in paragraph.iter() if t.tag.rsplit("}", 1)[-1] == "t"))
            parts.append(f"--- {name} ---\n" + "\n".join(text))
        if parts:
            (out / f"{source.name[:3]}-notes.txt").write_text("\n\n".join(parts), encoding="utf-8")
        for name in names:
            if re.search(r"/media/[^/]+$", name):
                target = out / f"{source.name[:3]}-{Path(name).name}"
                target.write_bytes(archive.read(name))
