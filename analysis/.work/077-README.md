# Document Similarity with Spark RDDs

Student ID: 12323203

## Files for submission

- `src/main/scala/DocSimilarity.scala`: the completed RDD-only application.
- `build.sbt`: Scala 2.12.18 and Spark Core 3.5.3, as in the starter kit.
- `out/part-00000`: the actual sample-run output, exactly 20 lines.
- `out/_SUCCESS`: Spark's successful-write marker.
- `report.pdf`: the required two-page report.
- `docsim.jar`: the compiled application, without bundled Spark dependencies.
- `project/build.properties`: pins the sbt version used to build the application.

## Build and run

Use JDK 17 and a Spark 3.5.3 distribution built for Scala 2.12. Spark 4.x uses
a different Scala binary version and must not be used with this JAR.

Open `build.sbt` as an sbt project in IntelliJ, or run:

```text
sbt package
spark-submit --class DocSimilarity --master "local[2]" docsim.jar data/corpus data/stopwords.txt out-new
```

After changing the code, run the rebuilt JAR instead:

```text
spark-submit --class DocSimilarity --master "local[2]" target/scala-2.12/docsim_2.12-1.0.jar data/corpus data/stopwords.txt out-new
```

Use the starter kit's `data` folder. The ZIP contains the submission files;
the unpacked project beside it also contains the sample inputs.
The three positional arguments are input directory, stop-word file, and output
directory. The output directory must not already exist. The supplied `out`
directory is the verified sample result, so choose a fresh directory for reruns.

The application prints token lists for the first two file names in ascending
order, followed by the 20 result lines. With fewer than 20 distinct pairs it
writes all available pairs. It preserves punctuation and removes only the
tokens specified by the assignment's preprocessing rules.

## Validation performed

- `sbt package` succeeded with Scala 2.12.18, Spark 3.5.3, and JDK 17.
- Local SparkSubmit execution matched every line of `expected_top20.txt`.
- Six edge-case documents produced all 15 correct pairs, including empty-set
  scores, repeated tokens, punctuation, whitespace, case changes, and ties.
- A separate deterministic 200-document corpus matched an independent
  reference calculation for its top 20 pairs. This was not the hidden corpus.
- Output checks verified one part file, the success marker, ordering, unique
  pairs, four decimal places, and agreement with the console output.
- Spark event logs recorded zero shuffle bytes for all three runs.

## ملاحظات التشغيل

الكود مكتمل ويستخدم RDDs فقط. التقرير باللغة الإنجليزية وبحد صفحتين.
النسخة المثبتة افتراضيًا على الجهاز وقت الفحص كانت Spark 4.2؛ اختُبر هذا
المشروع باستخدام Spark 3.5.3 وJDK 17 بدون تغيير إعدادات الجهاز العامة.
لا تشغّل ملف JAR على Spark 4.2. استخدم النسخة المحددة أعلاه، ومجلد إخراج جديدًا.
