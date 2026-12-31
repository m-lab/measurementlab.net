---
permalink: cloudflare-speedtest-dataset
title: "Cloudflare Speed Test Dataset"
chapter: Accessing Data
chapterOrder: 5
order: 7
status: draft
description: What the Cloudflare speed test dataset published by M-Lab contains, how to access it, and what its fields mean.
tags: [Data Access, BigQuery, Internet Quality, Speed Test]
difficulty: intermediate
---

M-Lab gives open access to the results of [Cloudflare's speed test](https://speed.cloudflare.com/) in BigQuery. Each result includes the speed test measurements and the Aggregated Internet Measurement (AIM) scores. The tests are run by Cloudflare, against Cloudflare's network. They are not NDT tests and do not use M-Lab servers.

Read more about the M-Lab and Cloudflare partnership: [M-Lab is now providing Cloudflare AIM data for open access](https://www.measurementlab.net/blog/cloudflare-aimscoredata-announcement/).

## Accessing the Data

The data is in this BigQuery view:

```
measurement-lab.cloudflare.speedtest_speed1
```

You can [open it in the BigQuery console](https://console.cloud.google.com/bigquery?project=measurement-lab&ws=!1m5!1m4!4m3!1smeasurement-lab!2scloudflare!3sspeedtest_speed1). If you are new to M-Lab data, first follow [Getting Started with M-Lab Data in BigQuery](/kb/getting-started-bigquery) to get free access.

The data starts in June 2022. In December 2026 it held about 61 million tests, with about 2 million added per month.

**Important note on the query size**: Every query reads the whole dataset, about 155 GB in December 2026. Unlike with the NDT tables, filtering by `date` or selecting fewer columns does not reduce this. These queries count toward the [daily limit per user](/kb/getting-started-bigquery/#query-costs-and-partition-pruning). If you plan to run many of them, you could save the rows you need to your own table (in a BigQuery table, a Colab notebook, a local Jupyter notebook, etc.) and query that instead.

### Example: Latency and Speed by Country

`latencyMs`, `download.bps`, and `upload.bps` are arrays with several values per test. This query first gets one value per test: the median latency, and the 90th percentile of the download and upload speeds. These are the defaults in Cloudflare's speed test code: see `latencyPercentile` and `bandwidthPercentile` in its [README](https://github.com/cloudflare/speedtest#readme). The query then takes the median across the tests in each country. Missing values are ignored in the medians, but `nb_tests` counts all tests:

```sql
WITH tests AS (
  SELECT
    clientCountry AS country,
    (SELECT APPROX_QUANTILES(latency, 100)[OFFSET(50)] FROM UNNEST(latencyMs) AS latency) AS latency_ms, -- for each test keep the median latency
    (SELECT APPROX_QUANTILES(bps, 100)[OFFSET(90)] FROM UNNEST(download.bps) AS bps) / 1e6 AS download_mbps, -- for each test keep the 90th percentile of download throughput in Mbps
    (SELECT APPROX_QUANTILES(bps, 100)[OFFSET(90)] FROM UNNEST(upload.bps) AS bps) / 1e6 AS upload_mbps -- for each test keep the 90th percentile of upload throughput in Mbps
  FROM `measurement-lab.cloudflare.speedtest_speed1`
  WHERE date = '2026-10-01'
)
SELECT
  country,
  COUNT(*) AS nb_tests,
  ROUND(APPROX_QUANTILES(latency_ms, 100)[OFFSET(50)], 1) AS median_latency_ms,
  ROUND(APPROX_QUANTILES(download_mbps, 100)[OFFSET(50)], 1) AS median_download_mbps,
  ROUND(APPROX_QUANTILES(upload_mbps, 100)[OFFSET(50)], 1) AS median_upload_mbps
FROM tests
GROUP BY country
HAVING nb_tests >= 100
ORDER BY nb_tests DESC
```

The first five rows of the results:

| country | nb_tests | median_latency_ms | median_download_mbps | median_upload_mbps |
| --- | --- | --- | --- | --- |
| US | 18524 | 24.0 | 219.0 | 46.6 |
| IN | 4628 | 24.8 | 99.6 | 63.2 |
| PH | 3012 | 24.9 | 157.8 | 94.7 |
| JP | 2612 | 18.4 | 153.9 | 92.7 |
| GB | 2385 | 15.1 | 178.3 | 79.1 |
| ... | ... | ... | ... | ... |

### Limitations

- **Results are not directly comparable with NDT.** The two tests use different methods and servers. To learn more, see
  - [Understanding Speed Test Results](/kb/understanding-speed-test-results) and
  - Lipphardt, F., Tashiro, M. and Fontugne, R., 2025, ["You wanna see some real speed? Comparative Analysis of global Measurement Lab and Cloudflare speed test results"](https://dl.acm.org/doi/pdf/10.1145/3763400.3763444).
- **Tests do not represent all Internet users.** People choose when to run a speed test, often because they suspect a problem.
- **Scores can change over time.** Cloudflare can update the AIM thresholds, so take care when comparing scores across years.

## Schema and Values

Each row is one test. All fields can be NULL, and array fields can be empty.

The descriptions are based on the documentation of [Cloudflare's speed test code](https://github.com/cloudflare/speedtest#readme) and [AIM scores](https://blog.cloudflare.com/aim-database-for-internet-quality/), matched to the fields by name. Those marked with † are not confirmed by that documentation: they are interpretations based on the field's name and type.

### Test

| Field | Type | Description and values |
| --- | --- | --- |
| `measurementUUID` | STRING | ID of the test. A very small number of rows may share an ID or have none. |
| `date` | DATE | Date of the test |
| `measurementTime` | TIMESTAMP | Time of the test † |
| `testVersion` | INTEGER | Version of the test † |
| `testOwner` | STRING | Owner of the test † |
| `measurementSet` | STRING | Set of measurements that the test belongs to † |

### Client and Server

| Field | Type | Description and values |
| --- | --- | --- |
| `clientAddress` | STRING | IP address or network prefix of the client † |
| `clientNetmask` | INTEGER | Prefix length that applies to `clientAddress` † |
| `clientIPVersion` | INTEGER | IP version used by the client: 4 or 6 † |
| `clientASN` | INTEGER | Autonomous System Number of the client's network † |
| `clientCountry` | STRING | Country of the client † |
| `clientRegion` | STRING | Region of the client † |
| `clientCity` | STRING | City of the client † |
| `isWarpClient` | BOOLEAN | `true` if the client was using Cloudflare WARP † |
| `serverPoP` | STRING | Cloudflare point of presence that served the test † |

### Speed

These are arrays, with one value for each request made during the test. †

| Field | Type | Description and values |
| --- | --- | --- |
| `download.bps` | FLOAT, repeated | Download speed in bits per second |
| `download.bytes` | INTEGER, repeated | Size of each download in bytes |
| `upload.bps` | FLOAT, repeated | Upload speed in bits per second |
| `upload.bytes` | INTEGER, repeated | Size of each upload in bytes |

To convert `bps` to Mbit/s, divide by 1,000,000.

### Latency, Jitter, and Packet Loss

| Field | Type | Description and values |
| --- | --- | --- |
| `latencyMs` | FLOAT, repeated | Round-trip latency on an idle connection, in milliseconds |
| `loadedLatencyMs.download` | FLOAT, repeated | Latency during downloads, in milliseconds |
| `loadedLatencyMs.upload` | FLOAT, repeated | Latency during uploads, in milliseconds |
| `jitterMs` | FLOAT | Average difference between consecutive idle latency values, in milliseconds |
| `loadedJitterMs.download` | FLOAT | Jitter during downloads, in milliseconds |
| `loadedJitterMs.upload` | FLOAT | Jitter during uploads, in milliseconds |
| `packetLoss.lossRatio` | FLOAT | Share of packets lost, from 0 (none) to 1 (all) † |
| `packetLoss.numMessages` | INTEGER | Number of packets used to measure loss † |
| `responsiveness` | FLOAT | Responsiveness of the connection; unit not documented † |

### AIM Scores

**What AIM Scores Mean**: A speed test reports several numbers, but it is not always clear what they mean for everyday use. AIM turns them into one score per use case. Each metric earns points, and the points are added up:

- *Streaming*: Download speed, packet loss, idle latency, increase in latency under load
- *Gaming*: Packet loss, idle latency, increase in latency under load
- *Video calls (RTC)*: Packet loss, jitter, idle latency, increase in latency under load

The total is then given a label: Bad, Poor, Average, Good, or Great. For the thresholds and the reasons behind them, see [Cloudflare's article](https://blog.cloudflare.com/aim-database-for-internet-quality/).

| Field | Type | Description and values |
| --- | --- | --- |
| `streamingScore.points` | FLOAT | Points for streaming |
| `streamingScore.classification` | STRING | Label for streaming: Bad, Poor, Average, Good, or Great |
| `gamingScore.points` | FLOAT | Points for gaming |
| `gamingScore.classification` | STRING | Label for gaming, same values |
| `voipScore.points` | FLOAT | Points for video calls (RTC) † |
| `voipScore.classification` | STRING | Label for video calls, same values † |
| `privacyScore.points` | FLOAT | Points for privacy † |
| `privacyScore.classification` | STRING | Label for privacy † |

### Reachability and Security Checks

Each check has two fields: `reachable` (BOOLEAN), whether the client could reach the test host, and `host` (STRING), the name of that host. †

| Field | What it checks |
| --- | --- |
| `reachabilityIPv4` | Whether the client can reach a host over IPv4 † |
| `reachabilityIPv6` | Whether the client can reach a host over IPv6 † |
| `nxdomainPollution` | Whether a domain name that does not exist still resolves to a host † |
| `rpkiOriginValidation` | Whether the client's network accepts a route that is invalid under RPKI † |

### Page Load Timings

These are arrays, in milliseconds.

| Field | Type | Description and values |
| --- | --- | --- |
| `navigationTimings.pageLoadTimeMs` | FLOAT, repeated | Time to load the page † |
| `resourceTimings.domainLookupTimeMs` | FLOAT, repeated | Time for the DNS lookup † |
| `resourceTimings.connectTimeMs` | FLOAT, repeated | Time to open the connection † |
| `resourceTimings.waitTimeMs` | FLOAT, repeated | Time waiting for the response † |
| `resourceTimings.ttfbMs` | FLOAT, repeated | Time to first byte † |
| `resourceTimings.responseTimeMs` | FLOAT, repeated | Time to receive the response † |

## Further Reading

- [M-Lab's announcement of the dataset](https://www.measurementlab.net/blog/cloudflare-aimscoredata-announcement/)
- [Cloudflare's article on AIM](https://blog.cloudflare.com/aim-database-for-internet-quality/)
- [Cloudflare's speed test code](https://github.com/cloudflare/speedtest)
- [The Internet Quality Barometer project](/iqb)
