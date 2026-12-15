---
permalink: byos-overview
title: "Running Your Own M-Lab Node: The BYOS Program"
chapter: Running a Node
chapterOrder: 7
order: 1
status: published
description: "An overview of M-Lab's Bring Your Own Server program — what it is, what's required, and how hosting a node contributes to global internet measurement."
tags: [Node Operations]
difficulty: intermediate
---

# Setting Up a Host-Managed M-Lab Server

> **Note:** Running the older Docker Compose setup? See the [autonode documentation](https://github.com/m-lab/autonode).

---

## Quick Navigation
1. [Registration](#registration)
2. [Requirements](#requirements)
3. [Eligibility](#eligibility)
4. [Software Deployment](#software-deployment)
5. [Operations & Monitoring](#operations--monitoring)

---

## Registration

**Start here:** Complete the [Infrastructure Contribution Form](https://docs.google.com/forms/d/e/1FAIpQLSejtmZJrW8BPuuhjG4FlGm0fFmN3cW6onvLsCxkd3UnECVd9Q/viewform?usp=dialog), which includes agreeing to M-Lab's:
- [Acceptable Use Policy](/aup)
- [Privacy Policy](/privacy)
- Technical Requirements (listed below)

**What happens next:**

| Step | Action |
|------|--------|
| 1 | M-Lab reviews your submission |
| 2 | M-Lab confirms eligibility |
| 3 | M-Lab provides your API key and configuration details |

> **Note:** If you contribute more than 10 servers or are otherwise exceptional, M-Lab may propose a Memorandum of Understanding (MoU).

If hosting a server is not the best way for your organization to contribute to M-Lab, consider [other options](/contribute/).

---

## Requirements

### Server Requirements

#### Hardware
| Component | Minimum | Recommended |
|-----------|---------|-------------|
| CPU | 4 × 2 GHz (Intel class) | More is better at busy sites |
| RAM | 4 GB | More is better at busy sites |
| Disk | 50 GB | 100 GB or more |

> **Why the disk recommendation?** Under normal operation, measurement data uploads to M-Lab's archive and is removed locally. If the upload is interrupted, data accumulates until the connection is restored. Typical nodes generate ~4 GB/month; busy nodes can reach 20 GB/month or more.

#### Machine Type
- Physical or virtual machines are both acceptable
- The underlying hardware **must not** carry significant shared workloads

#### Operating System
<!-- keep in sync with m-lab/byos-debian docs/operator/installing.md,
"Before You Start" -->
- An amd64 machine running **Ubuntu 24.04** or newer, **Debian 12 (bookworm)** or newer, or another Debian derivative with a C library at least as recent as bookworm's (see [build](https://github.com/m-lab/byos-debian/blob/main/docs/design/build.md#package-build))
- The kernel must provide the `tcp_bbr` module

#### Network
<!-- keep the uplink minimum in sync with m-lab/byos-debian
docs/operator/configuring.md, "Settings" -->
| Requirement | Specification |
|-------------|--------------|
| IPv4 | 1 static address |
| IPv6 | 1 static address *(may be waived in regions where IPv6 is not adequately deployed)* |
| Uplink | 10 Gb/s preferred; minimum = the greater of 1 Gb/s or 2× the fastest locally available consumer-grade connection |

> **Uplink example:** If 1 Gb/s consumer connections are available locally, your server needs at least 2 Gb/s.

#### Firewall — Required Open Ports
<!-- keep in sync with m-lab/byos-debian docs/design/architecture.md,
"Ports" -->
| Port | Purpose |
|------|---------|
| 80 | Unencrypted NDT tests |
| 443 | Encrypted NDT tests |
| 9990–9995 | Monitoring |

---

### Operational Requirements

Host organizations must:

- [ ] Keep contact information at M-Lab up to date
- [ ] Monitor email from **host-managed@measurementlab.net**
- [ ] Respond promptly to M-Lab team requests
- [ ] Apply operating system updates as needed
- [ ] Keep the `mlab-node` package up to date *(unattended upgrades do this automatically)*
- [ ] Provide their own server health monitors and alerts
- [ ] Monitor traffic volumes and server loads, adjusting serving probability as necessary

---

## Eligibility

M-Lab accepts contributions from **organizations only** — not individuals.

### Eligible Organization Types
- Internet service providers, hosting providers, and network operators
- Universities, research institutions, and public-sector bodies
- Non-profits operating network infrastructure or public internet services
- Other organizations operating publicly documented internet services

### What Your Organization Must Provide

| Requirement | Details |
|-------------|---------|
| Verifiable public presence | A working website, registry entry, or equivalent that confirms the organization exists and that you are authorized to represent it |
| NOC/support email | Must use your organization's own domain — personal addresses (e.g. @gmail.com, @outlook.com, @yahoo.com) are **not** accepted |
| Named point of contact | A designated individual responsible for server health and for responding to messages from host-managed@measurementlab.net |

---

## Software Deployment

M-Lab distributes the node software as a Debian package, `mlab-node`.
This section covers the common case: installing a new node
interactively. The [operator documentation](https://github.com/m-lab/byos-debian/blob/main/docs/operator/README.md)
of the package covers everything else: unattended installation, the
meaning of each setting, changing the configuration, upgrades, and
removal.

---

### Step 1 — Add the APT Repository

<!-- keep in sync with m-lab/byos-debian docs/operator/installing.md,
"Adding the APT Repository" -->

```bash
sudo install -d -m 0755 /etc/apt/keyrings
sudo curl -fsSL https://us-central1-apt.pkg.dev/doc/repo-signing-key.gpg \
    -o /etc/apt/keyrings/artifact-registry.asc
sudo tee /etc/apt/sources.list.d/mlab-node.sources <<'EOF'
Types: deb
URIs: https://packages.measurementlab.net/ar
Suites: mlab-node
Components: main
Signed-By: /etc/apt/keyrings/artifact-registry.asc
EOF
sudo apt update
```

---

### Step 2 — Install the Package

```bash
sudo apt install mlab-node
```

The installer asks for the API key that M-Lab sent you and for the
IATA code of the nearest large international airport. It proposes
values for the other settings: check them. The
[configuring](https://github.com/m-lab/byos-debian/blob/main/docs/operator/configuring.md#settings)
page explains each setting.

Once every required setting has a value, the installer starts the
node and enables it at boot.

---

### Step 3 — Check the Node

```bash
systemctl status mlab-node.target
```

If no errors appear, your machine should begin receiving production M-Lab tests **within about one minute**.

---

## Operations & Monitoring

### Test Volume and Probability
<!-- keep in sync with m-lab/byos-debian docs/operator/configuring.md,
"Settings" -->

Your M-Lab node will receive traffic from **many networks**, not just your own. The M-Lab [Locate Service](https://github.com/m-lab/locate) directs clients to the geographically closest server — this applies to your own users and users on other networks alike. If your server is the only M-Lab server for a large region, it may attract a significant amount of test traffic.

> **Important:** M-Lab does **not** use network topology or latency (e.g., RTT) to select servers. Selection is based entirely on geolocation.

Use the `PROBABILITY` variable to control how often the Locate Service sends traffic to your server. Note that this affects your own network's users as well.

**To change `PROBABILITY` (or any other setting):**

```bash
sudo dpkg-reconfigure mlab-node
```

See [configuring](https://github.com/m-lab/byos-debian/blob/main/docs/operator/configuring.md)
for other ways in which `mlab-node` can be configured.

---

### Server Selection — How It Works

| Factor | Used? |
|--------|-------|
| Geographic distance | ✅ Yes — primary criterion |
| Network topology | ❌ No |
| Latency / RTT | ❌ No |
| Same network/country | ❌ No |

The selected server may be in a different network than the client's, or in a different country.

This design is **intentional** — M-Lab specifically tests interconnects. M-Lab acknowledges that in some regions, international interconnection is expensive or impractical, and is considering adding an in-country bias option for those cases.

**Geolocation method:** The Locate Service uses [Google App Engine's built-in geolocation](https://cloud.google.com/appengine/docs/flexible/reference/request-headers#app_engine-specific_headers), falling back to a [Maxmind GeoLite2 database](https://dev.maxmind.com/geoip/geolite2-free-geolocation-data/) when App Engine cannot geolocate a client.

> **Debugging tip:** Use your browser's developer tools to inspect the `X-LOCATE-CLIENTLATLON` and `X-LOCATE-CLIENTLATLON-METHOD` response headers from the [Locate Service](https://locate.measurementlab.net/v2/nearest/ndt/ndt7).

---

### Automatic DNS Hostname

Once running, your server automatically receives a public DNS name from the Autojoin API:

```
ndt-<IATA><ASN>-<IPv4_HEX>.<ORGANIZATION>.autojoin.measurement-lab.org
```

| Placeholder | Meaning |
|-------------|---------|
| `IATA` | 3-letter IATA code from your configuration |
| `ASN` | AS number of the machine's IPv4 address (determined automatically via CAIDA Routeviews) |
| `IPv4_HEX` | Hexadecimal representation of the machine's IPv4 address |
| `ORGANIZATION` | Your organization name |

**Example:**
```
ndt-oma396982-22486078.mlab.autojoin.measurement-lab.org
```

---

### Prometheus Metrics Endpoints

M-Lab collects metrics from your server but **will not alert you** to problems. Set up your own monitoring and alerting.

| Service | Endpoint |
|---------|----------|
| [ndt-server](https://github.com/m-lab/ndt-server) | `http://<hostname/ip>:9990/metrics` |
| [jostler](https://github.com/m-lab/jostler) | `http://<hostname/ip>:9991/metrics` |
| [uuid-annotator](https://github.com/m-lab/uuid-annotator) | `http://<hostname/ip>:9992/metrics` |
| [heartbeat](https://github.com/m-lab/locate/tree/main/cmd/heartbeat) | `http://<hostname/ip>:9993/metrics` |
| [traceroute-caller](https://github.com/m-lab/traceroute-caller) | `http://<hostname/ip>:9994/metrics` |
| [node_exporter](https://github.com/prometheus/node_exporter) | `http://<hostname/ip>:9995/metrics` |

**Most useful for host operators:**

- **`ndt-server`** — track test rates using the `ndt7_client_test_results_total` metric
- **`node_exporter`** — monitor CPU, memory, disk, and other system resources

**Example PromQL query** — ndt7 subtests (downloads plus uploads) served per minute:

```promql
60 * sum(rate(ndt7_client_test_results_total{result!="error-without-rate"}[5m]))
```

> Many tutorials are available online for setting up Prometheus scraping and Grafana dashboards.

---

### Calibration

M-Lab monitors server resource consumption and data accuracy. M-Lab may:
- Ask you to make configuration changes or improvements
- Reduce your test volume if results are deemed inaccurate, in order to protect overall data quality

---

## Autojoin — What Happens Automatically

Once your machine is running, the following occur without manual intervention (see the [Autojoin API](https://github.com/m-lab/autojoin), the [Locate API](https://github.com/m-lab/locate), and [ndt-server](https://github.com/m-lab/ndt-server)):

<img width="1460" height="923" alt="image" src="https://github.com/user-attachments/assets/8099fa87-dcf2-4398-be23-f917e755493e" />


```
Register with Autojoin API
        ↓
Distribute credentials & metadata to local services
        ↓
Report node health to Locate API
        ↓
Clients run NDT tests targeting this node
        ↓
NDT measurements are archived
        ↓
NDT measurements are published to BigQuery
```
