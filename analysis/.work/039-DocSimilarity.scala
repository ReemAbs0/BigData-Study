import java.util.Locale

import org.apache.hadoop.fs.Path
import org.apache.spark.{SparkConf, SparkContext}

object DocSimilarity {

  def jaccard(a: Set[String], b: Set[String]): Double = {
    val union = a union b
    if (union.isEmpty) 0.0
    else (a intersect b).size.toDouble / union.size
  }

  def main(args: Array[String]): Unit = {
    require(args.length == 3,
      "Usage: DocSimilarity <inputDir> <stopwordsFile> <outputDir>")
    val Array(inputDir, stopwordsPath, outputDir) = args
    val sc = new SparkContext(new SparkConf().setAppName("DocSimilarity"))

    try {
      // Only the small stop-word list is collected to the driver.
      val stopWords = sc.textFile(stopwordsPath).collect().toSet
      val stopWordsBc = sc.broadcast(stopWords)

      // Task 1: keep the file name and its complete text.
      val docs = sc.wholeTextFiles(inputDir).map {
        case (path, content) => (new Path(path).getName, content)
      }.filter { case (fileName, _) => fileName.endsWith(".txt") }

      // Task 2: apply the required steps in order; keep punctuation.
      val tokens = docs.mapValues { content =>
        content.split("\\s+").toList
          .filter(word => word.nonEmpty)
          .map(word => word.toLowerCase(Locale.ROOT))
          .filter(word => !stopWordsBc.value.contains(word))
          .filter(word => word.length > 1)
      }

      // Fetch only two token lists for the report, never the entire corpus.
      tokens.takeOrdered(2)(Ordering.by[(String, List[String]), String](_._1))
        .foreach { case (fileName, words) =>
          println(s"TOKENS $fileName: ${words.mkString("List(", ", ", ")")}")
        }

      // Task 3: cache the sets reused by the Cartesian product.
      val tokenSets = tokens.mapValues(_.toSet).cache()
      val scores = tokenSets.cartesian(tokenSets)
        .filter { case ((d1, _), (d2, _)) => d1 < d2 }
        .map { case ((d1, a), (d2, b)) => (d1, d2, jaccard(a, b)) }

      // Task 4: highest score first; names ascending when scores are equal.
      val pairOrder = Ordering.by[(String, String, Double), (Double, String, String)] {
        case (d1, d2, score) => (-score, d1, d2)
      }
      val top20 = scores.takeOrdered(20)(pairOrder)

      // One output partition produces one part-00000, in the selected order.
      val result = sc.parallelize(top20.toSeq, 1).map {
        case (d1, d2, score) =>
          String.format(Locale.ROOT, "%s,%s,%.4f", d1, d2, Double.box(score))
      }
      result.saveAsTextFile(outputDir)
      result.take(20).foreach(println)

      tokenSets.unpersist()
      stopWordsBc.destroy()
    } finally {
      sc.stop()
    }
  }
}
