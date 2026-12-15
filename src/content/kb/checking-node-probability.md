---
permalink: checking-node-probability
title: "FAQ: Checking Node Probability and Status"
chapter: Running a Node
chapterOrder: 7
order: 5
status: published
description: How to use the M-Lab Locate Service API to verify your node's probability setting and registration status.
tags: [Node Operations]
difficulty: beginner
---

**Q: How can I verify my node's current probability setting and registration status?**

**A:** Ask the M-Lab Locate Service which nodes it knows about. Its registrations endpoint lists every registered node with its probability and health.

## Check Registration, Probability, and Health

```bash
curl -s "https://locate.measurementlab.net/v2/siteinfo/registrations?format=geo&org=<ORGANIZATION>" \
    | jq '.features[].properties'
```

Replace `<ORGANIZATION>` with your organization name, which the node learns when it registers:

```bash
sudo cat /run/mlab-node/metadata/registration.env
```

Each node in the output looks like this:

```json
{
  "health": 1,
  "hostname": "ndt-oma396982-22486078.mlab.autojoin.measurement-lab.org",
  "machine": "oma396982-22486078",
  "org": "mlab",
  "probability": 0.1,
  "type": "physical",
  "uplink": "10g"
}
```

- `probability` is the `PROBABILITY` setting of the node: see [Test Volume and Probability](/kb/byos-overview/#test-volume-and-probability)
- `health` is the score the node's heartbeat service reports: 0 means that the Locate Service does not send clients to the node
- if your node is missing, it is not registered with the Locate Service

The `/v2/nearest` endpoint is not a reliable check: the Locate Service considers each node with its probability at every request, so a node with probability 0.1 appears in about one response out of ten, and only for clients near it.

## Common Issues

- **Node missing**: check the registration service, as explained in [FAQ: Troubleshooting Node Registration](/kb/register-node-troubleshooting)

- **Health 0**: the heartbeat service reports 0 when ndt-server does not accept connections on ports 80 and 443. Check both services:

  ```bash
  sudo journalctl -u mlab-node-heartbeat
  sudo journalctl -u mlab-node-ndt-server
  ```

- **Healthy, but no tests**: the Locate Service also skips nodes that M-Lab's own monitoring marks as unhealthy, which this output does not show. Contact M-Lab support.

- **Wrong probability**: change it with `sudo dpkg-reconfigure mlab-node`. See the [configuring](https://github.com/m-lab/byos-debian/blob/main/docs/operator/configuring.md) page of the package documentation.

## Metrics

To track the tests your node serves, see [Prometheus Metrics Endpoints](/kb/byos-overview/#prometheus-metrics-endpoints).
