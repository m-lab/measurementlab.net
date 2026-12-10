---
permalink: ip-address-mismatch
title: "FAQ: IP Address Mismatch in Node Configuration"
chapter: Running a Node
chapterOrder: 7
order: 2
status: published
description: How to fix an M-Lab BYOS node that is unreachable due to a mismatch between the configured IP and the server's actual public IP.
tags: [Node Operations]
difficulty: beginner
---

> **Note:** Running the older Docker Compose setup? See the [autonode documentation](https://github.com/m-lab/autonode).

**Q: My node is unreachable even though it's running. What could be wrong?**

**A:** A common issue is an IP address mismatch between your node configuration and your server's actual public IP. This happens when:

- Your node configuration (`/etc/mlab-node/node.env`) has `IPV4=X.X.X.X`
- But your server is actually registering from a different IP address
- DNS records point to the configured IP, making the server unreachable

## Fix

1. Identify your server's actual public IP address
2. Run the installer questions again and enter the correct IPv4
   address (the node restarts with the new value):

```bash
sudo dpkg-reconfigure mlab-node
```

To edit the configuration by hand instead, see the [configuring](https://github.com/m-lab/byos-debian/blob/main/docs/operator/configuring.md) page of the package documentation.
