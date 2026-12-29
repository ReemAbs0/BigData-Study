// =====================================================================================
//  Big Data Engineering (10672333) — Live demo: RDD creation, transformations, actions
//  Language: Scala · Tool: spark-shell + Spark Web UI
// =====================================================================================
//
//  HOW TO RUN
//  ----------
//  1. Start the shell:
//         spark-shell
//  2. Open the Web UI in a browser next to the terminal:  http://localhost:4040
//     (if 4040 is taken, Spark uses 4041, 4042 ... — the shell prints the address)
//  3. Paste the code ONE BLOCK AT A TIME (blocks are separated by "// ---- STEP").
//     Every statement is written on a single line, so plain copy-paste works.
//     Rehearsal tip: `:load rdd_walkthrough.scala` runs the whole file end to end.
//
//  TIMING PLAN
//  -----------
//  [00–03]  Part 0  Setup, open the Web UI
//  [03–08]  Part 1  Creating RDDs from Scala Lists, partitions
//  [08–13]  Part 2  Transformations are lazy: filter, map, lineage
//  [13–20]  Part 3  Actions: count, collect, reduce, sum, take, first
//  [20–28]  Part 4  Pair RDDs: reduceByKey, shuffle, two-stage DAG
//  [28–36]  Part 5  cache(): same job without vs with caching, Storage tab
//  [36–40]  Part 6  Web UI recap, questions, take-home exercises
//


// =====================================================================================
// PART 1 — CREATING RDDs FROM SCALA LISTS                                    
// =====================================================================================

// ---- STEP 1.1  Ordinary Scala Lists (these live only in the driver's memory)
val numbers = List(12, 7, 25, 3, 18, 40, 9, 31, 14, 6, 22, 15)
val sales = List(("Nablus", "Laptop", 1200.0), ("Ramallah", "Phone", 650.0), ("Nablus", "Phone", 700.0), ("Hebron", "Laptop", 1100.0), ("Jenin", "Tablet", 400.0), ("Ramallah", "Laptop", 1300.0), ("Nablus", "Tablet", 450.0), ("Hebron", "Phone", 600.0), ("Jenin", "Laptop", 1150.0), ("Ramallah", "Tablet", 500.0))
val sentences = List("spark is fast", "spark is lazy", "rdds are immutable", "spark caches rdds")


// ---- STEP 1.2  CREATION: parallelize turns a List into an RDD with 4 partitions
val numbersRDD = sc.parallelize(numbers, 4)
val salesRDD = sc.parallelize(sales, 4)
val sentencesRDD = sc.parallelize(sentences, 2)
println(numbersRDD.getNumPartitions)
// >> 4


// =====================================================================================
// PART 2 — TRANSFORMATIONS ARE LAZY: filter, map                             
// =====================================================================================

// ---- STEP 2.1  filter: keep only even numbers

val evens = numbersRDD.filter(n => n % 2 == 0)

// ---- STEP 2.2  map: square each value
val squared = evens.map(n => n * n)


// ---- STEP 2.3  The plan (lineage) Spark has recorded so far
println(squared.toDebugString)
// >> (4) MapPartitionsRDD[..] at map ...
// >>  |  MapPartitionsRDD[..] at filter ...
// >>  |  ParallelCollectionRDD[..] at parallelize ...



// =====================================================================================
// PART 3 — ACTIONS: count, collect, reduce, sum, take, first                 
// =====================================================================================

// ---- STEP 3.1  count
sc.setJobDescription("3.1 count numbers"); println(numbersRDD.count())
// >> 12
sc.setJobDescription("3.1 count evens"); println(evens.count())
// >> 6

// ---- STEP 3.2  collect: bring ALL results back to the driver (use only on small data!)
sc.setJobDescription("3.2 collect squared"); println(squared.collect().mkString("|"))
// >> 144, 324, 1600, 196, 36, 484

// ---- STEP 3.3  reduce: combine elements pairwise with an associative, commutative function
sc.setJobDescription("3.3 reduce sum"); println(squared.reduce((a, b) => a + b))
// >> 2784
sc.setJobDescription("3.3 reduce max"); println(numbersRDD.reduce((a, b) => if (a > b) a else b))
// >> 40


// ---- STEP 3.4  sum: numeric shortcut (always returns a Double)
sc.setJobDescription("3.4 sum numbers"); println(numbersRDD.sum())
// >> 202.0
sc.setJobDescription("3.4 sum squared"); println(squared.sum())
// >> 2784.0

// ---- STEP 3.5  take / first: only fetch a few elements
sc.setJobDescription("3.5 take 3"); println(numbersRDD.take(3).mkString(", "))
// >> 12, 7, 25
sc.setJobDescription("3.5 first"); println(numbersRDD.first())
// >> 12

// UI:  Jobs tab — one job PER ACTION, each with the description we set.
//      Click "3.2 collect squared" → DAG Visualization: a single blue stage containing
//      parallelize → filter → map. filter and map are NARROW: no data moves between
//      partitions, so Spark pipelines them into one stage.


// =====================================================================================
// PART 4 — PAIR RDDs AND reduceByKey (the shuffle)                          
// =====================================================================================

// ---- STEP 4.1  filter on tuples: laptop sales only
val laptops = salesRDD.filter(s => s._2 == "Laptop")
sc.setJobDescription("4.1 count laptops"); println(laptops.count())
// >> 4
sc.setJobDescription("4.1 laptop revenue"); println(laptops.map(s => s._3).sum())
// >> 4750.0

// ---- STEP 4.2  map to (key, value) pairs, then reduceByKey
val cityAmount = salesRDD.map(s => (s._1, s._3))
val cityTotals = cityAmount.reduceByKey((a, b) => a + b)
sc.setJobDescription("4.2 revenue per city"); cityTotals.collect().sortBy(-_._2).foreach(println)
// >> (Ramallah,2450.0)
// >> (Nablus,2350.0)
// >> (Hebron,1700.0)
// >> (Jenin,1550.0)


// ---- STEP 4.3  Same pattern, counting: number of sales per city
sc.setJobDescription("4.3 sales count per city"); salesRDD.map(s => (s._1, 1)).reduceByKey(_ + _).collect().sortBy(_._1).foreach(println)
// >> (Hebron,2)
// >> (Jenin,2)
// >> (Nablus,3)
// >> (Ramallah,3)

// ---- STEP 4.4  Classic word count (map + reduceByKey on words)
val wordCounts = sentencesRDD.flatMap(line => line.split(" ")).map(w => (w, 1)).reduceByKey(_ + _)
sc.setJobDescription("4.4 word count"); wordCounts.collect().sortBy(-_._2).foreach(println)
// >> (spark,3)   then (is,2), (rdds,2), and the words that appear once

// ---- STEP 4.5  The lineage now contains a shuffle
println(cityTotals.toDebugString)
// >> (4) ShuffledRDD[..] at reduceByKey ...
// >>  +-(4) MapPartitionsRDD[..] at map ...
// >>     |  ParallelCollectionRDD[..] at parallelize ...


// UI:  Open job "4.2 revenue per city" → DAG shows TWO stages:
//        Stage A: parallelize → map            (writes shuffle files)
//        Stage B: ShuffledRDD from reduceByKey  (reads shuffle files)
//      Stages tab: compare "Shuffle Write" of Stage A with "Shuffle Read" of Stage B.
//      reduceByKey also combines locally BEFORE the shuffle, so less data travels.

// ---- STEP 4.6  Run the same action again, then look at the UI
sc.setJobDescription("4.6 revenue per city (again)"); cityTotals.collect().length
// >> 4
// UI:  The new job shows Stage A in GREY, labelled "skipped": Spark reused the shuffle
//      files it already wrote. Good lead-in to caching, where WE decide what to keep.


// =====================================================================================
// PART 5 — CACHING WITH cache()                                            
// =====================================================================================

// ---- STEP 5.1  Simulate an expensive transformation (20 ms per element)
def slowDouble(x: Int): Int = { Thread.sleep(20); x * 2 }
val bigList = (1 to 400).toList
val slowRDD = sc.parallelize(bigList, 4).map(slowDouble)


// ---- STEP 5.2  WITHOUT cache: every action recomputes everything
sc.setJobDescription("5.2 no cache: count #1"); spark.time(println(slowRDD.count()))
// >> 400
// >> Time taken: ~2000 ms
sc.setJobDescription("5.2 no cache: count #2"); spark.time(println(slowRDD.count()))
// >> 400
// >> Time taken: ~2000 ms   ← same cost again!

// ---- STEP 5.3  Mark the RDD for caching (cache() itself is LAZY — nothing runs yet)
slowRDD.cache()
println(slowRDD.getStorageLevel)
// UI:  Storage tab is still EMPTY — marking is not the same as storing.

// ---- STEP 5.4  First action after cache(): computes AND stores the partitions
sc.setJobDescription("5.4 cache: count #1 (fills cache)"); spark.time(println(slowRDD.count()))
// >> 400
// >> Time taken: ~2000 ms
// UI:  Storage tab now lists "slowRDD": 4/4 partitions cached, 100 % in memory, size.

// ---- STEP 5.5  Later actions read from memory
sc.setJobDescription("5.5 cache: count #2 (from memory)"); spark.time(println(slowRDD.count()))
// >> 400
// >> Time taken: a few tens of ms
sc.setJobDescription("5.5 cache: sum (from memory)"); spark.time(println(slowRDD.sum()))
// >> 160400.0
// >> Time taken: a few tens of ms
// UI:  Open job "5.5 cache: count #2" → in the DAG the cached RDD has a GREEN DOT,
//      meaning its partitions were read from the cache instead of recomputed.
//      Stages tab → task durations dropped from ~2 s to milliseconds.

// ---- STEP 5.6  Release the memory when done
slowRDD.unpersist()
// UI:  Refresh the Storage tab — the entry is gone.



// =====================================================================================
// PART 6 — WEB UI RECAP AND WRAP-UP                                         
// =====================================================================================
//
//  UI tour (click through each tab once more):
//    Jobs        one job per ACTION; description, duration, stages per job
//    Stages      one stage per chain of NARROW transformations; a new stage after
//                every SHUFFLE (reduceByKey); tasks = partitions; shuffle read/write
//    DAG         blue boxes = stages, dots = RDDs, green dot = cached RDD,
//                grey stage = skipped (results reused)
//    Storage     cached RDDs, fraction cached, memory used
//    Executors   cores, memory, tasks completed (local[4] = 1 driver/executor, 4 cores)
//
//  Key takeaways:
//    1. Creation: sc.parallelize(list, numPartitions)
//    2. Transformations (filter, map, flatMap, reduceByKey) are lazy and return new RDDs
//    3. Actions (count, collect, reduce, sum, take, first) trigger jobs
//    4. Narrow transformations stay in one stage; reduceByKey causes a shuffle → new stage
//    5. cache() is lazy; the first action fills it, later actions reuse it
//
//  Take-home exercises (use the `sales` list):
//    a) Average sale amount per product (hint: map to (product, (amount, 1)), then reduceByKey)
//    b) Cities whose total revenue exceeds 2000 (reduceByKey, then filter)
//    c) Cache cityAmount, run two different actions on it, and screenshot the green dot in the DAG
//
// =====================================================================================
