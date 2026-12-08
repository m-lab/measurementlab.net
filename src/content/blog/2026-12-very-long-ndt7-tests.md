---
permalink: 2026-12-very-long-ndt7-tests
title: The Curious Case of Very Long NDT Tests
excerpt: >-
  Giga Meter data from Malawi and Moldova shows NDT download tests lasting
  much less or much more than the expected 10 seconds. We explain why short
  tests happened and how we fixed them, and what we learned so far about tests
  running for up to 100 seconds.
authors:
  - simone-basso
status: published
categories:
  - NDT7
  - Data Analysis
  - TCP_INFO
  - Partnership
publishedDate: 2026-12-04
---
> **TL;DR:** These are the main technical takeaways from our analysis
> of client-side (Giga Meter) and server-side (M-Lab) NDT data. They
> are mostly relevant to ndt7-js integrators and to researchers and
> data analysts working with NDT data.
>
> 1. If you are integrating ndt7-js, upgrade to version 0.1.5, which
>    includes the fix ensuring tests do not run for less than 10
>    seconds on high-latency paths.
>
> 2. We identified a corner case where the ndt7-js client runs for
>    a very long time (up to 100 seconds). The root cause has not been
>    identified yet. All we know is that the 12-second JavaScript
>    timer supposed to interrupt the test fires very late compared
>    to its expected schedule.
>
> 3. The tcp-info data associated with these very-long tests
>    seems to suggest two distinct causes:
>
>    *Q (queue)*, where a large queue builds up in the server's send
>    buffer, and the bottleneck takes a long time to drain it (maybe
>    the sender overestimates the path capacity?).
>
>    *Z (zero-window)*, where we see zero-window samples, suggesting
>    that the receiver (i.e. the client code) stops reading the socket (for
>    unknown reasons), so the send buffer drains slowly.
>
> Please [reach out to us][contact] (or email
> [support@measurementlab.net][support]) if you also experience (2) or (3)
> in your ndt7-js integration, and/or if you have ideas regarding potential
> root causes or how we could debug this issue.

An [NDT][ndt] download test is [designed][ndt7-spec] to last about
10 seconds: the server stops sending after 10 seconds, and the client
should give up a few seconds later. And yet, in the wild, there are download
tests running for as long as 100 seconds. If this sounds puzzling,
you are not alone. I was confused too when I started investigating the
duration of NDT speed tests as part of our [collaboration with Giga][cop].

Some context first. [Giga][giga] is a partnership between [UNICEF][unicef]
and [ITU][itu] to connect every school to the Internet. As part of
this effort, Giga monitors schools' connection quality using a tool
called [Giga Meter][giga-meter] that runs periodic NDT tests.

Besides running the tests, Giga Meter also submits client-side data to
Giga's own measurements database. We have access to that database,
where each test is a row, indexed by a unique per-test identifier,
recording how long the test took and the measured download speed.

On the M-Lab side, several tables describe each test, indexed
by the same unique identifier, from different points of view: the
NDT server's own and that of helper measurement services (called
"sidecars"). For example, they record the download speed and
the round-trip time over the course of the test, as well
as its duration.

By joining these tables on the identifier, we obtain the story of
each test from both the client and the server perspectives. In turn,
this surfaces issues that we would otherwise be unaware of.

One such issue is the one discussed in this blog post. The original
puzzle was why test durations seen by the client varied so widely
(between 6 and 100 seconds), when an NDT test is [specified][ndt7-spec]
to run for approximately 10-12 seconds.

This turned out to be two separate questions:

1. Why are there tests shorter than 10 seconds?

2. Why are there tests much longer than 10 seconds?

To answer these questions, we focused on Giga Meter data from Malawi
and Moldova, from January to July 2026. If you are curious about the
details, you can find them in [our analysis repository][2026-06-tcpinfo].

In the end, the short tests had a fairly simple cause, which has since
been fixed, so I will start with them as a warm-up. The long tests are
what caught my attention, and they take up the rest of this post.

## A short section about short tests

Shorter-than-expected tests are relatively frequent for Malawi and
Moldova. When we looked at the data, about one test in eight (6,742 of
53,855) ended noticeably before the expected 10 seconds.

My colleague [Roberto][roberto] and I went looking for the reason, and we found
it in [our JavaScript implementation of NDT][ndt7-js], used by Giga
Meter. A single 12-second timer covered finding a server, connecting,
and running the test proper.

This implementation choice made sense for keeping tests short, but it
demonstrably hurts on high-latency paths. Imagine a satellite connection
with 250 milliseconds of latency, where each message exchange with a
remote server takes about half a second. Finding the right NDT server
and connecting to it take about 5 seconds, so the test starts with
only 7 seconds left on the clock.

On higher-latency paths, it gets worse, as illustrated by the first row of
the following figure:

![Before the fix, finding a server and connecting use part of the
12-second timer, and the test is cut short. After the fix, the timer
starts with the test.](../../assets/images/blog/2026-12-very-long-ndt7-tests/stopwatch.png)

The fix, implemented in [m-lab/ndt7-js#111][ndt7-js-111] and shown in
the second row of the figure, is to use two timeouts: one for the steps
before the test and another one for the test itself. This way, our
timer no longer cuts the test short. (Whether the test then stops at
10 seconds sharp is another story, as we shall soon see.)

Giga Meter includes this fix starting from [version 2.0.4][giga-meter-2.0.4].

The Go client did not need changes, since it already kept the two timeouts
separate. The NDT specification, on the other hand, was ambiguous about when the
10 seconds start, so we clarified it in [m-lab/ndt-server#426][ndt-server-426].

## A much longer section about very long tests

Longer-than-expected tests are less frequent. About one test in 40
(1,260 of 53,855) ran for more than 12.5 seconds, and one in 100 ran for
more than 16 seconds. The longest test ran for 100 seconds. It was a
test from Malawi running at about 700 kbit/s, where the round-trip time
(RTT; how long a message exchange takes) grew from 40 milliseconds to about
10 seconds over the test duration.

This was really confusing: as we have seen, the NDT client used by Giga
Meter has a 12-second timer, and this timer clearly works, since it cuts
tests short. So, how can a test run for more than 12 seconds, let alone
for 100 seconds?

Our first suspect was the environment running our code. Giga Meter
is a desktop application built with [Electron][electron], which runs
JavaScript using the same engine as the Chrome browser. With help from
an AI assistant, we looked for reasons why Electron could delay a timer,
without finding a convincing explanation.

So we changed the question. Instead of asking why the timer fires late,
we asked: what keeps those tests running for so long? Is it queuing in
the network? Is it something else?

To answer this question, we decided to combine and cross-compare the
three data sources available to us:

1. The NDT server, which periodically collects statistics about
the network connections it is serving

2. The [tcp-info sidecar][tcp-info-sidecar], which collects the same
statistics by querying data from the Linux kernel

3. The Giga Meter client, which saves the overall test runtime

One thing to keep in mind: the NDT server stops observing a connection
once it closes it, but closing a connection does not make it disappear
right away. The kernel may keep it alive for a while, and the tcp-info
sidecar lets us see for how long.

The following figure shows the percentage of tests that are still running
after a given amount of time for each data source:

![Share of tests still running versus seconds since the test started,
on a logarithmic scale, for the NDT server, the tcp-info sidecar, and
Giga Meter. All three curves drop sharply around 10 seconds. The
server curve ends at 15 seconds, while the sidecar and Giga Meter
curves continue much longer, up to 207.7 and 100.7 seconds
respectively.](../../assets/images/blog/2026-12-very-long-ndt7-tests/tier-durations.png)

Here are the main takeaways from the figure:

1. The NDT server stops sending after 10 seconds and is done with
every connection by 15 seconds, as designed.

2. The tcp-info sidecar shows that some connections stay alive much
longer: a few in a thousand are still alive after 1 minute, and
the longest one lasted more than 3 minutes.

3. Giga Meter shows a similar long tail, which ends with our
100-second test.

Curiously, the sidecar sees connections lasting much longer than Giga
Meter's tests. This would be interesting to study, but it is a detour
from our main question, so we have not investigated it yet.

Back to our main question, then. Our initial hypothesis was that the
server's close message waits in line behind the data still queued, as
shown in the following figure for our 100-second test:

![Two rows showing the path from the NDT server to Giga Meter: the
server's send buffer, a queue at a router on the path, and the client's
receive buffer. In the first row, at 15 seconds, the server closes the
connection, but the close sits in the send buffer behind the data (1.4
MB were still waiting there at 13 seconds). In the second row, at 100.7
seconds, the queues are empty and the close reaches Giga Meter, which
ends the test.](../../assets/images/blog/2026-12-very-long-ndt7-tests/close-in-line.png)

This hypothesis follows from how NDT works. The server keeps writing
data as fast as the kernel accepts it, such that the kernel never runs
out of data to send and only the network limits the speed. The extra
data waits in two places: the server's send buffer and the bottleneck
queue in the network.

To illustrate the model, consider this simplified example. Imagine that
the server writes all its data at the start of the test, say 10 MB, and
that the connection delivers data at 800 kbit/s (100 kB/s) on average,
which is what NDT reports as the download speed. Giga Meter would then
need 100 seconds to receive everything, and the close message would
arrive only after that. Meanwhile, the 12-second timer is apparently
on vacation, so the runtime is 100 seconds instead of 12 seconds.

Of course, reality is more complex than this example, but the model is
good enough to let us ask more precise questions. During the test, does
most of the data wait in the send buffer or in the bottleneck queue?
That is, is the send buffer too large, or is the bottleneck too slow
at draining its queue?

We investigated these questions using the tcp-info sidecar data. Our
findings are preliminary: confirming them requires looking at [packet
captures][pcaps], which we have not done yet.

Here is what we learned. In the long tests, most of the data waits in
the send buffer, and we found two reasons for it:

1. In the first case, which we call Q (for queue), the network is the
slow part (median RTT is 785 ms and median delivery rate is 0.16 Mbit/s).
These connections are slower than most, and their speed and RTT vary during
the test, so the data in the send buffer takes a long time to drain.

2. In the second case, which we call Z (for zero window), Giga Meter
is the slow part. It is unknown which part of the Giga Meter app
causes this issue (Giga Meter proper, Electron, or the `m-lab/ndt7-js`
library; for all we know, this might even be caused by the operating
system itself). What we know is that the median RTT is
116 ms, the median delivery rate is 1.92 Mbit/s and we see in tcp-info
signs of a zero window. As strange as it may seem, a zero window
strongly hints that the client code stopped reading for a while, so
the data cannot move forward.

The following figure shows both cases:

![Two rows showing the path from the NDT server to Giga Meter. In the
Q row, the network is the slow part: the send buffer is full, the
bottleneck queue holds a little data, and Giga Meter waits for data.
In the Z row, the receiver is the slow part: Giga Meter is not
reading, its receive buffer is full, and it tells the server to stop
sending, so the send buffer stays full.](../../assets/images/blog/2026-12-very-long-ndt7-tests/two-classes.png)

Q is by far the most common case: of the 820 tests that ran for more
than 15 seconds, 685 (84%) are Q, 95 (12%) are Z, and the remaining
40 fit neither class.

## What this means for Giga Meter measurements

Giga uses these measurements to assess the connectivity of schools,
so it is worth discussing how each issue affects them.

Short tests may underestimate the download speed, especially on
high-latency paths. TCP needs some time to reach the full speed of
the path, and a shorter test spends a larger fraction of its time
in this initial phase.

For long tests, the impact depends on the class. In Q, the test
keeps loading the school's connection for longer than expected,
competing with (and possibly disrupting) other traffic.

In Z, the bottleneck is the client rather than the network. In one
Z test we examined in detail, the network delivered data at about
20-35 Mbit/s whenever the client was reading, yet the test as a
whole achieved only about 3 Mbit/s. In such cases, the speed
reported by the client is lower than what the network could deliver.

## Conclusion and future work

Giga Meter's client-side data, combined with M-Lab's server-side
data, allowed us to investigate the overall duration of NDT tests
using our ndt7-js client.

We focused on NDT tests run by Giga Meter in Malawi and Moldova, from
January to July 2026, that were unexpectedly short or long. About one
test in eight was too short, and the cause was simple: a single timer
covering both connection establishment and the test proper. This is now
fixed in our JavaScript client and in Giga Meter.

About one test in 40 was too long, running for more than 12.5 seconds
and up to 100 seconds. These tests happen because the 12-second timer
of our JavaScript client does not always fire on time (for currently
unknown reasons). What keeps them running is data piling up in the
server's send buffer, which takes a long time to drain either because
the network speed varies and becomes too slow (Q, 84% of the tests
longer than 15 seconds) or because the client stops reading for
a while (Z, 12%). We do not know yet why the client would stop reading.

To find out why the timer fires late and why the client seems to stop
reading, we could instrument our JavaScript client, collect and submit
statistics. To mitigate the long tests, the server
could reset the connection after 15 seconds, discarding the queue. An
alternative is `TCP_NOTSENT_LOWAT`, a socket option limiting how
much unsent data can wait in the send buffer.

[2026-06-tcpinfo]: https://github.com/bassosimone/2026-06-tcpinfo
[contact]: https://www.measurementlab.net/contact/
[cop]: https://www.measurementlab.net/blog/giga-mlab-cop/
[electron]: https://www.electronjs.org/
[giga]: https://giga.global/
[giga-meter]: https://meter.giga.global/
[giga-meter-2.0.4]: https://github.com/unicef/project-connect-daily-check-app/releases/tag/v2.0.4
[itu]: https://www.itu.int/
[ndt]: https://www.measurementlab.net/tests/ndt/
[ndt-server-426]: https://github.com/m-lab/ndt-server/pull/426
[ndt7-js]: https://github.com/m-lab/ndt7-js
[ndt7-js-111]: https://github.com/m-lab/ndt7-js/pull/111
[ndt7-spec]: https://github.com/m-lab/ndt-server/blob/v0.26.1/spec/ndt7-protocol.md
[pcaps]: https://www.measurementlab.net/kb/core-service-packet-headers/
[roberto]: https://www.measurementlab.net/people/roberto-dauria/
[support]: mailto:support@measurementlab.net
[tcp-info-sidecar]: https://www.measurementlab.net/kb/core-service-tcp-info/
[unicef]: https://www.unicef.org/
