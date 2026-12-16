---
permalink: 2026-12-byos-debian
title: 'Bring Your Own Server with sudo apt install mlab-node!'
excerpt: >-
  BYOS servers now run the mlab-node Debian package, which installs new
  versions by itself. We explain how to install it on a new server, how to
  migrate from autonode, and how to send us feedback.
authors:
  - simone-basso
status: published
categories:
  - Announcement
  - Contribution
  - Infrastructure
  - Platform
publishedDate: 2026-12-16
---

Want to [contribute][byos] a server to M-Lab? Already doing it? Then this
announcement is for you! Installing a server is now one `apt install`
command away. Well, almost. Let's proceed in order.

[BYOS][byos-program] (Bring Your Own Server) is our program for
organizations that want to run M-Lab software on their own servers.
Each server joins our worldwide platform: it serves [NDT][ndt] tests to
the public, and it helps us measure the Internet from more network
locations.

Until now, BYOS operators used [autonode][autonode], which is based on
[Docker Compose][docker-compose]. With autonode, operators had to update
the M-Lab software on their machines by hand, so machines could fall
behind.

This matters for data quality. While we update the servers we manage
ourselves, BYOS servers depend on their operators. So, when we fix a
data quality bug in `ndt-server`, part of the platform keeps collecting
data with that bug.

Wouldn't it be nice if the BYOS software updated itself automatically?

Enter [`mlab-node`][byos-debian], a Debian package bundling the BYOS software.
By default, it checks for new versions once a day and installs them
with [unattended-upgrades][unattended-upgrades]. Operators do less work,
and our servers and the BYOS servers evolve together.

Or, in meme form (with apologies to autonode, which served us well so far):

![Meme with the title BYOS. Top, "How it started": a terminal where
updating autonode takes a git pull, a stash, a merge conflict in env,
vim, and docker compose. Bottom, "How it's going": a terminal where the
unattended-upgrades log shows that mlab-node was
upgraded.](../../assets/images/blog/2026-12-byos-debian/meme.png)

## Installing a new server

Your server must meet our [requirements][requirements] and run Ubuntu
24.04 or newer, or Debian 12 or newer. The [BYOS overview][byos]
describes the whole procedure, including who can contribute and what we
expect from operators. Here is an outline:

1. you register with M-Lab, telling us about your organization and your
server, and we send you an API key;

2. you add the M-Lab APT repository;

3. you run `sudo apt install mlab-node` and answer the questions about
your machine.

## Migrating from autonode

Now that `mlab-node` is out, we are [deprecating autonode][deprecation]. If you
already run an autonode server, we will contact you by email. Don't want to
wait? Well, you can also migrate your machine *right now*. The server
keeps its hostname, and the [migration guide][migrating] describes the
whole procedure. Here is an outline:

1. you stop Docker Compose;

2. you add the M-Lab APT repository;

3. you run `sudo apt install mlab-node` and answer the questions with
the values from your autonode `env` file;

4. you move the results that your server has not uploaded yet;

5. you remove Docker Compose.

## Try it! Test it! Provide feedback!

We run `mlab-node` on a few machines of our own, but we wrote it for you,
and you are the best judges of how well it works. Some questions we would
like you to answer:

- the installer guesses the answers to many of its questions: are the
  guesses right for your machine, and what else should it automate?

- a single `systemd` target starts and stops all the software, so you can
  manage it with the standard `systemd` tools: what other tools would
  help you?

- if you migrated from autonode, how did it go?

Curious about the internals? The [design documents][design] explain our
choices, from privilege separation to the start-stop model, and we would
love to read your comments on them.

For all of this, write to [host-managed@measurementlab.net][email] or
open an issue in the [GitHub repository][byos-debian].

[autonode]: https://github.com/m-lab/autonode
[byos-debian]: https://github.com/m-lab/byos-debian
[byos-program]: https://www.measurementlab.net/byos/
[byos]: https://www.measurementlab.net/kb/byos-overview/
[deprecation]: https://github.com/m-lab/autonode/pull/54
[design]: https://github.com/m-lab/byos-debian/tree/main/docs/design
[docker-compose]: https://docs.docker.com/compose/
[email]: mailto:host-managed@measurementlab.net
[migrating]: https://github.com/m-lab/byos-debian/blob/main/docs/operator/migrating.md
[ndt]: https://www.measurementlab.net/tests/ndt/
[requirements]: https://www.measurementlab.net/kb/byos-overview/#requirements
[unattended-upgrades]: https://ubuntu.com/server/docs/how-to/software/automatic-updates/
