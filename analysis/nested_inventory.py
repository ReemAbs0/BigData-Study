"""Inspect teaching artifacts inside the supplied demo archive without unpacking datasets."""
import csv
import io
import json
import pathlib
import shutil
import sys
import tempfile
import xml.etree.ElementTree as ET
import zipfile

root = pathlib.Path(__file__).resolve().parent
dest = root / "nested-text"
dest.mkdir(exist_ok=True)
rows = []
with zipfile.ZipFile(sys.argv[1]) as outer, tempfile.TemporaryFile() as temp:
    name = next(n for n in outer.namelist() if n.endswith("/spark-demos-master.zip"))
    with outer.open(name) as source:
        shutil.copyfileobj(source, temp)
    temp.seek(0)
    with zipfile.ZipFile(temp) as nested:
        for index, entry in enumerate(nested.infolist()):
            if entry.is_dir():
                continue
            path = pathlib.PurePosixPath(entry.filename)
            ext = path.suffix.lower()
            teaching = ext in (".scala", ".docx", ".md", ".ipynb") and ".ipynb_checkpoints" not in entry.filename
            row = {"source": entry.filename, "bytes": entry.file_size, "kind": "teaching artifact" if teaching else "data or support", "text_file": ""}
            if teaching:
                data = nested.read(entry)
                if ext == ".docx":
                    with zipfile.ZipFile(io.BytesIO(data)) as doc:
                        tree = ET.fromstring(doc.read("word/document.xml"))
                        parts = []
                        for p in tree.iter():
                            if p.tag.rsplit("}", 1)[-1] == "p":
                                parts.append("".join(t.text or "" for t in p.iter() if t.tag.rsplit("}", 1)[-1] == "t"))
                        content = "\n".join(parts)
                elif ext == ".ipynb":
                    notebook = json.loads(data)
                    content = "\n\n".join("".join(c.get("source", [])) for c in notebook.get("cells", []))
                else:
                    content = data.decode("utf-8-sig", errors="replace")
                filename = f"{index:03d}.txt"
                (dest / filename).write_text(content, encoding="utf-8")
                row["text_file"] = filename
            rows.append(row)
with (root / "nested-inventory.csv").open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
print(f"{len(rows)} nested entries, {sum(bool(r['text_file']) for r in rows)} teaching artifacts")
