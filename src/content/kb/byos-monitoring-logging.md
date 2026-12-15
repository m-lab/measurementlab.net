---
permalink: byos-monitoring-logging
title: "FAQ: BYOS Monitoring and Logging"
chapter: Running a Node
chapterOrder: 7
order: 4
status: published
description: Where to find the Prometheus metrics and the logs of an M-Lab
  BYOS node.
tags:
  - Node Operations
difficulty: intermediate
---
> **Note:** Running the older Docker Compose setup? See the [autonode documentation](https://github.com/m-lab/autonode).

**Q: How should I monitor my BYOS M-Lab node, and where do its logs go?**

**A:** Since M-Lab does not provide alerts or notifications for BYOS nodes, you must set up your own monitoring system.

## Prometheus Metrics

The node's services expose Prometheus metrics on ports 9990–9995: see
[Prometheus Metrics Endpoints](/kb/byos-overview/#prometheus-metrics-endpoints)
for the list. The most useful are ndt-server's
`ndt7_client_test_results_total` (test rates) and node_exporter
(CPU, memory, disk usage).

## Logs

The node's services log to the systemd journal. For example, to follow
ndt-server's logs:

```bash
sudo journalctl -u mlab-node-ndt-server -f
```

journald limits its own disk use (by default, 10% of the file system,
at most 4 GB; see `journald.conf(5)`). See
[operating](https://github.com/m-lab/byos-debian/blob/main/docs/operator/operating.md)
for more.
