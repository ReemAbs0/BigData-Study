"""Index source mentions for review. Matches are leads, not verified topic coverage."""
import collections
import csv
import hashlib
import re
import sys
from pathlib import Path

root = Path(__file__).resolve().parent
sys.stdout.reconfigure(encoding="utf-8")
with (root / "inventory.csv").open(encoding="utf-8-sig") as f:
    rows = list(csv.DictReader(f))
terms = {
    "Big Data": r"big data|بيك داتا|البيك داتا|البيانات الضخمة",
    "Hadoop / HDFS": r"hadoop|hdfs|هادوب|الهادوب|نيم نود",
    "MapReduce": r"map.?reduce|مابينج|ماب ريديوس|ريديوسر|كومباينر",
    "Spark architecture": r"spark.?context|spark.?session|executor|driver|سبارك كونتكست|اكزيكيوتر|الدرايفر",
    "Scala": r"scala|سكالة|السكالة|سكالا|كيس كلاس|ميكسن",
    "RDD": r"\brdds?\b|ار دي دي|ردي دي|ترانسفورميشن|اكشن|كلوجر|لازي",
    "DataFrame / SQL": r"dataframe|dataset|spark sql|سبارك سيكول|سبارك سيكويل|دايتا فريم|كاستلي|catalyst",
    "Columnar formats": r"parquet|columnar|orc\b|باركيه|كولومنار",
    "MongoDB / NoSQL": r"mongodb|nosql|مانجو دي بي|مانجو ديبي|نوسيكول|نوسي كيو ال",
    "Bloom filter": r"bloom filter|بلوم فلتر|بلوم فيلتر",
    "Jaccard / MinHash / LSH": r"jaccard|minhash|locality.sensitive|جاكارد|مين هاش|لوكالتي",
    "Sketches": r"hyperloglog|count.min|كاونت مين|هايبر لوجلوج",
    "ML pipelines": r"mllib|machine learning|estimator|transformer|ماشين ليرنينج|ترانسفورمر|استيميتر",
    "Regression / classification": r"regression|classification|titanic|boston housing|ريجريشن|كلاسيفيكيشن",
    "Recommendation / ALS": r"recommender|recommendation|\bALS\b|ريكومنديشن|التوصيات",
    "NLP": r"\bNLP\b|tokeniz|stop.?words|natural language|ان ال بي|تكست مايننج",
    "Streaming": r"streaming|watermark|micro.?batch|ستريمينج|ويندو اغريغيشن|ووترمارك",
    "Kafka": r"kafka|كافكا|الكافكا|برووديوسر|كونسيومر",
    "TensorFlow / Keras": r"tensorflow|keras|تينسورفلو|كيراس",
}
index = []
questions = []
hashes = collections.defaultdict(list)
for row in rows:
    ident = int(row["id"])
    txt = root / "extracted-text" / f"{ident:03d}.txt"
    if row["kind"] == "exam image":
        image = root / ".work" / f"{ident:03d}-{Path(row['source']).name}"
        hashes[hashlib.sha256(image.read_bytes()).hexdigest()].append(row["source"])
    if not txt.exists():
        continue
    text = txt.read_text(encoding="utf-8-sig", errors="replace")
    for term, pattern in terms.items():
        hits = list(re.finditer(pattern, text, re.I))
        if hits:
            first = hits[0].start()
            timestamp = list(re.finditer(r"\[\d{2}:\d{2}(?::\d{2})?\]", text[:first]))
            index.append({"id": ident, "source": row["source"], "kind": row["kind"], "topic": term,
                          "mentions": len(hits), "first_timestamp": timestamp[-1].group() if timestamp else ""})
    if row["kind"] == "exam image":
        en = text.split("AR OCR")[0].replace("EN OCR", "")
        lines = [s.strip() for s in en.splitlines() if s.strip()]
        for i, line in enumerate(lines):
            if re.search(r"^(?:Q\s*\d+\s*[).:]|Which\b|What\b|Why\b|How\b|Given\b|Assume\b|Explain\b|Define\b|Compare\b|Write\b|The type of\b|Does this\b)", line, re.I):
                questions.append({"image_id": ident, "source": row["source"], "line": i + 1,
                                  "ocr_candidate": " ".join(lines[i:i+3])[:400], "verified": "no"})
for filename, data in [("topic-mentions.csv", index), ("question-candidates.csv", questions)]:
    with (root / filename).open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=data[0].keys())
        w.writeheader()
        w.writerows(data)
duplicates = [names for names in hashes.values() if len(names) > 1]
print("Topic matches:", len(index), "Question candidates:", len(questions), "Exact duplicate image groups:", len(duplicates))
for names in duplicates:
    print(" = ".join(names))
