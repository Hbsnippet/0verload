# Engine field guide

## Reading the model

Version 1 documents load as version 2 with seed 42. The migration keeps V1 traffic, nodes, limits, topology and speed. Current exports store settings, excluding worker state. A reset starts a fresh run and restarts the seed sequence. Replay is deterministic for the same ordered graph and edits on the same ticks. Reordering edges can change which target gets a remainder, a preferred primary or the hot key.

At each 20 ms tick the worker generates read and write cohorts, delivers due flights, services finite queues and routes results. A service step consumes capacity / 50 credits, with fractional capacity carried forward. Latency is the age of successful work including the final tick. The p50, p95 and p99 nearest ranks use weighted ages over the last second of simulated time. The error percentage uses terminal outcomes in the same window. Per-node drops include failed attempts. The worker reports a snapshot approximately every 100 ms of wall time. The UI renders sampled particles independently. Pausing freezes the engine even when the worker has accumulated catch-up time.

### Retry walkthrough

With 1,000 reads/s and a 20% budget, the first simulated second can schedule at most 200 extra attempts. This is a cumulative run budget. Unspent allowances can be used later. For a failed cohort, the engine schedules only the eligible count and terminally fails the remainder. A retry retains its original client, birth tick and read type and re-enters at that client. Writes never retry. Its delay is one tick plus the base delay times two raised to the previous retry count, multiplied by seeded jitter between 0.5 and 1.5. The backoff component is capped at ten seconds. A retry must fit within the original timeout to be scheduled. Attempt counts include scheduled retries. A delayed retry belongs to pending work, never simultaneously to failures.

To compare, configure a gateway followed by an offline database. Run once without retries and once with three retries, 100 ms base delay and a 20% budget. Restore the database after two seconds. Compare attempt counts and request costs against recovered completions. Retries can hide transient outages but increase service demand. Aggressive retries can keep a recovering service overloaded.

### Edge controls

* DNS routes the existing traffic cohort to the closest healthy direct target by directed latency at TTL refresh. It caches the decision through intervening outages. A removed link forces re-resolution. There is no separate lookup traffic or recursive health probe.
* One-way transit adds one tick, global network delay, receiving-node delay and the directed region matrix entry, rounded up to ticks. The diagonal is always zero. Regional outage is equivalent to killing the affected nodes. A load balancer skips offline direct targets immediately.
* CDN and cache terminate successful read hits. Misses and all writes continue. A gateway uses its own service capacity, queue and delay.
* Rate limiters start with a full burst bucket. Each tick replenishes up to capacity / 50 tokens, capped by burst. Excess arrivals fail immediately, even if buffer is nonzero. A burst smaller than one tick of service constrains throughput.
* A circuit breaker uses a rolling second of downstream attempt outcomes. When sample and percentage thresholds are met, it opens until cooldown expires. One arriving logical request acts as a half-open probe. Its next outcome closes or reopens the breaker. Prior epochs cannot decide a new probe. The circuit can remain half-open indefinitely without traffic.
* API autoscaling requires sustained per-tick utilization above or below the configured thresholds. It scales by one replica per decision. New capacity starts after startup delay. Cooldown starts at activation. Hard minimum and maximum changes apply immediately. The shared FIFO survives scaling and normal scale-in requires an empty backlog. Short bursts and sparse fractional traffic may not sustain a scaling signal.

### Storage and geography

* Connect a parent to role-tagged databases. Reads prefer healthy replicas, then the first healthy primary. Writes require the first healthy primary. Unmarked sibling links are ignored by this routing rule. No election occurs. Restore the failed primary or explicitly change roles. Writes increment a separate replication count for each live replica sharing a parent. A replica read within the configured lag plus regional delay after a primary write is at risk of staleness. This models a risk window, without a durable replication stream, catch-up or consensus. Replication does not consume client service capacity.
* A shard router sends the seeded hot fraction to the first link and distributes the remainder uniformly by round robin. With three links and 70% skew, the first shard receives approximately 80%. Use unmarked databases for sharding. Mixing sharding, DNS and explicit replica routing at the same hop is unsupported.
* Kafka divides incoming cohorts into ordered partitions. A shared bounded FIFO drains at broker capacity. Partition index modulo the number of healthy workers assigns each partition to one consumer. Additional consumers beyond the partition count receive no work. With no available workers the broker retains its backlog until retention expiry, timeout or overflow. Lag measures work waiting for dispatch. Admission, expiry and terminal job completion are distinct. Order covers dispatch within a partition under stable assignment. The model omits acknowledgements, durable offsets, rebalance delays and exactly-once guarantees. Downstream workers can still queue or drop work.
* The illustrative USD cost sums active non-client replica-hours, handled node operations per million including client and retry work, and cross-region transfer at 1 decimal kB per dispatched request. Each tick uses the current coefficients. There is no storage charge or separate replication charge. Monthly projection assumes the measured workload continues for 730 hours. Cost per million successes is unavailable until at least one success. Coefficients are editable examples only.

### Composing DNS and database roles

DNS narrows the eligible routes first. Database role selection only examines that set. A cached primary may serve reads even if a replica is healthy in a different region. If the cached destination fails, requests can fail until the TTL refreshes. A DNS decision pointing only to a replica cannot accept writes. To support both roles in each region, have DNS target a regional gateway that connects to its primary and replicas.

### Live route changes

The route picker replaces one link in place and appends the new service’s outgoing link. Keeping sibling order preserves shard priority. The new service inherits the destination region. The editor validates the entire graph and records one undo step. A queue must feed a worker directly, and a role-tagged database must remain visible to the parent that chooses between reads and writes.

Flights carry a destination ID, so a route switch leaves already dispatched work in flight. Queued work uses the current outgoing links when the source processes it. Undo restores the graph while simulated time keeps advancing. Extra hops add transit time and can cause timeouts. An overloaded or unavailable new service can still drop traffic.

Manual API scaling registers the new server alongside the original on each directly connected load balancer. Each other inbound connection gets its own balancer so unrelated ingress paths stay separate. A disconnected API has no traffic to reroute. This operation creates graph nodes immediately and is separate from policy-driven autoscaling with startup delay.
