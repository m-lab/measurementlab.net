---
permalink: register-node-troubleshooting
title: "FAQ: Troubleshooting Node Registration"
chapter: Running a Node
chapterOrder: 7
order: 3
status: published
description: Steps to diagnose and fix a stopped or unresponsive registration service on a BYOS node.
tags: [Node Operations]
difficulty: intermediate
---

> **Note:** Running the older Docker Compose setup? See the [autonode documentation](https://github.com/m-lab/autonode).

**Q: My M-Lab node's registration service has stopped sending updates. How do I troubleshoot this?**

**A:** If the registration service (`mlab-node-register`) stops communicating with M-Lab, follow these steps:

## Step 1: Extract Logs for Diagnosis

```bash
sudo journalctl -u mlab-node-register > register-logs.txt
```

## Step 2: Restart the Node

```bash
sudo systemctl restart mlab-node.target
```

## Step 3: Escalate if Needed

Send the logs to M-Lab support for analysis if the issue persists.

The registration service is critical for keeping your node visible in the M-Lab platform, so address any issues promptly.

For more on checking and controlling a running node, see the [operating](https://github.com/m-lab/byos-debian/blob/main/docs/operator/operating.md) page of the package documentation.
