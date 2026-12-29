"""Read-only analysis of the supplied archive. No course files are modified."""
import collections
import csv
import html
import json
import pathlib
import re
import shutil
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile
from html.parser import HTMLParser

archive = pathlib.Path(sys.argv[1]).resolve()
out = pathlib.Path(__file__).resolve().parent
scratch = out / ".work"
scratch.mkdir(exist_ok=True)
texts = out / "extracted-text"
texts.mkdir(exist_ok=True)

class TextParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []
        self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1
        if tag in ("p", "div", "li", "br", "h1", "h2", "h3", "pre", "tr"):
            self.parts.append("\n")
    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.skip:
            self.skip -= 1
    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)

def xml_text(data):
    root = ET.fromstring(data)
    paragraphs = []
    for p in root.iter():
        if p.tag.rsplit("}", 1)[-1] == "p":
            words = [n.text or "" for n in p.iter() if n.tag.rsplit("}", 1)[-1] == "t"]
            if words:
                paragraphs.append("".join(words))
    return "\n".join(paragraphs)

rows = []
with zipfile.ZipFile(archive) as z:
    for index, entry in enumerate(z.infolist()):
        if entry.is_dir():
            continue
        name = entry.filename
        path = pathlib.PurePosixPath(name)
        ext = path.suffix.lower()
        web_asset = any(part.endswith("_files") for part in path.parts)
        if web_asset:
            kind = "web asset"
        elif "/سنوات/" in name and ext in (".jpg", ".png", ".jpeg"):
            kind = "exam image"
        elif ext == ".mp4":
            kind = "lecture recording"
        elif ext == ".txt" and "/محاضرات/" in name:
            kind = "lecture transcript"
        elif ext in (".pdf", ".docx", ".pptx", ".html", ".md", ".scala", ".csv", ".txt"):
            kind = "course document"
        elif ext == ".zip":
            kind = "nested archive"
        else:
            kind = "support file"
        row = dict(id=index, source=name, kind=kind, extension=ext, bytes=entry.file_size,
                   text_file="", status="inventoried")
        if kind == "nested archive" and (texts / f"{index:03d}.txt").exists():
            row["text_file"] = f"{index:03d}.txt"
            row["status"] = "archive inventory extracted"
            rows.append(row)
            continue
        if kind in ("lecture transcript", "course document", "exam image", "nested archive"):
            safe = f"{index:03d}-{path.name}"
            target = scratch / safe
            with z.open(entry) as src, target.open("wb") as dst:
                shutil.copyfileobj(src, dst)
            row["status"] = "copied for analysis"
            content = None
            if ext in (".txt", ".md", ".scala", ".csv"):
                content = target.read_text(encoding="utf-8-sig", errors="replace")
            elif ext == ".html":
                parser = TextParser()
                parser.feed(target.read_text(encoding="utf-8", errors="replace"))
                content = "".join(parser.parts)
            elif ext in (".docx", ".pptx"):
                with zipfile.ZipFile(target) as doc:
                    if ext == ".docx":
                        content = xml_text(doc.read("word/document.xml"))
                    else:
                        slides = sorted((n for n in doc.namelist() if re.fullmatch(r"ppt/slides/slide\d+\.xml", n)),
                                        key=lambda n: int(re.search(r"(\d+)\.xml", n).group(1)))
                        content = "\n\n".join(f"--- {n} ---\n{xml_text(doc.read(n))}" for n in slides)
            elif ext == ".zip":
                with zipfile.ZipFile(target) as nested:
                    content = "\n".join(f"{i.file_size}\t{i.filename}" for i in nested.infolist() if not i.is_dir())
            if content is not None:
                dest = texts / f"{index:03d}.txt"
                dest.write_text(content, encoding="utf-8")
                row["text_file"] = dest.name
                row["status"] = "text extracted"
        existing = texts / f"{index:03d}.txt"
        if existing.exists() and kind in ("course document", "exam image") and not row["text_file"]:
            row["text_file"] = existing.name
            row["status"] = "OCR draft" if kind == "exam image" else "PDF text extracted"
        rows.append(row)
with (out / "inventory.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=list(rows[0]))
    writer.writeheader()
    writer.writerows(rows)
print(json.dumps(collections.Counter(r["kind"] for r in rows), ensure_ascii=False, indent=2))
print("Analysis copies:", scratch)
