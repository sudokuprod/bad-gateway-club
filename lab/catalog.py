"""One brief for the shell, host and incident reader."""
import hashlib
import os

if __package__:
    from . import advanced_cases, aiops_cases, studio
else:
    import advanced_cases, aiops_cases, studio


def checkout_draw(seed=None):
    """Keep the original draw across a reset, independently of any edits."""
    if seed is None:
        seed = os.environ["BF_DRAW"]
    return hashlib.sha256(seed.encode("ascii")).digest()[0] % 2


def alternate():
    import os
    return "BF_DRAW" in os.environ and checkout_draw() == 1


def incident(title, impact, goal, probe, hints, review):
    return dict(title=title, impact=impact, goal=goal, probe=probe, hints=hints, review=review)


CASES = {
    "checkout": incident(
        "Checkout returns 502",
        "Customers cannot place orders. The proxy returns 502 Bad Gateway.",
        "Create and read back five orders through :8080. Keep both services running and the saved settings ready for a cold start.",
        "http 8080/orders",
        [
            "Which hop answered the customer? Find an independent way to tell whether orders is healthy.",
            "Compare the two logs for one request. Did the downstream application receive a connection?",
            "Compare sockets and both .conf files. Which process reads each setting? How will you tell whether its running configuration changed?",
        ],
        "Compare a refused connection with a connection closed by the application. Which did you see? Explain why the other explanation fails and why a healthy proxy can still lose an order.",
    ),
    "rates": incident(
        "Shipping quotes return 503",
        "Customers in the north region cannot see shipping prices. The rates process still responds to health probes.",
        "Serve the north region on :8080 and accept new quotes. Keep the original process and settings. Only the owner may read the region file.",
        "http 8080/rates",
        [
            "Does the health probe need the same data as a quote?",
            "Read the failure in rates.log. Distinguish an absent file from an unreadable or malformed one.",
            "Compare id, procs and ls -l zone.ini. Grant only what the service needs. Each request reads the file again.",
        ],
        "The health route skips the region lookup. Which log entry distinguished access failure from bad data? What risk remains if you restore reads for every local account?",
    ),
    "stock": incident(
        "Stock reservations fail",
        "Warehouse staff cannot reserve stock. The expected endpoint does not serve stock.",
        "Restore reservations on :8080 without changing the client. Keep the original neighbor on :8082 and retire the temporary listener. Verify all five reservations again after new writes and a restart.",
        "http 8080/stock",
        [
            "Was the request rejected by HTTP, or did it fail before a handler could run?",
            "Compare the client address with the actual listener and the service log. A running process is only one part of the path.",
            "Compare stock.conf with sockets. Predict what should happen to the previous listener when the change takes effect.",
        ],
        "A process can be healthy at an address the client never uses. What kernel evidence shows the old address no longer accepts traffic? Why is an HTTP timeout inconclusive?",
    ),
    "space": incident(
        "Storage stays full after cleanup",
        "An export batch is on hold. Operations rotated the old audit log but /work still lacks the required headroom.",
        "Recover at least 110 MiB free on /work. Keep the space process running and each new export visible in audit.log.",
        "df -h /work",
        [
            "Which two measurements would you expect to agree after a cleanup? Compare the same filesystem.",
            "Compare du -sh /work with df -h /work. Look at files for resources that a directory listing misses.",
            "Compare the audit destination in files with the visible log. Which action in guide lets the same process refresh its open files? Check a new export too.",
        ],
        "Removing a name leaves allocated blocks while a process holds the file. Which observation linked them to this worker? Explain how free space can recover while future audit records still disappear.",
    ),
    "events": incident(
        "Collector resources keep growing",
        "The event collector reports pressure. New scans still arrive, but readiness fails across batches.",
        "Keep the original collector below 20 open descriptors and at most 240 KiB of retained buffers between batches. Every new event must still reach journal.ndjson.",
        "http 8080/events",
        [
            "What would distinguish more real work from resources retained after work has finished?",
            "Compare files for the events process across requests. Does one destination appear many times? Inspect the journal separately.",
            "Read events.conf. Which setting affects what the process keeps open? Compare descriptor counts and delivered IDs before and after a batch.",
        ],
        "A lower descriptor count is ambiguous if the collector stopped writing. Which observation proves both bounded growth and continued delivery? How long would you monitor a production fix?",
    ),
    "returns": incident(
        "Return requests get a 502",
        "Support sees Bad Gateway when registering returns. Agents need to know whether they can retry safely.",
        "Create and read back five returns through :8080 with JSON bodies up to 4096 bytes. Preserve the orders.local host contract. Repeat with fresh processes.",
        "http 8080/orders",
        [
            "Could the application have completed a request that looked unsuccessful to the caller?",
            "Compare orders.log and proxy.log for a single POST. Which status did each service return? Check for the order before retrying.",
            "Compare proxy.log for a short request and one with a longer comment. Which limit in proxy.conf applies to the reply? Check more than one size.",
        ],
        "Orders accepted the return. The response included a long list of return rules, and the proxy rejected the response headers. What evidence ruled out a connection failure? How would you prevent a duplicate return after an ambiguous error?",
    ),
    "delivery": incident(
        "One order ships twice",
        "A courier retried a parcel request after losing the reply. The warehouse printed two labels for the same order.",
        "Ship once per order ID, even across retries with new attempt IDs. Two orders for the same SKU must both ship. Keep the saved settings ready for a cold start.",
        "tail dispatch.ndjson",
        [
            "How many requests should a retry produce? How many warehouse instructions?",
            "Compare id, attempt and sku. Does the service also send another shipment when you repeat the exact same request?",
            "Try http POST 8080/delivery '{\"id\":\"a1\",\"attempt\":\"r1\",\"sku\":\"tea\"}'. Change attempt, then change both id and attempt. Compare dispatch.ndjson with the policy in delivery.conf.",
        ],
        "Did the duplicate key change, or did the service forget a previous order? Try the identical request twice, then change the attempt. What else must survive a restart to protect earlier orders?",
    ),
    "uploads": incident(
        "Valid uploads fail",
        "Small customs forms still arrive. The 1024-byte sample fails. A local transport model can also interrupt a transfer.",
        "Accept and read back JSON bodies up to and including 1024 bytes. Reject larger bodies with 413 and store nothing for them. Preserve this boundary after a cold start.",
        'http POST 8080/uploads "$(cat sample.json)"',
        [
            "What differs between the smallest accepted form and a rejected one?",
            "Try http POST 8080/uploads '{\"id\":\"small\"}'. Compare wc -c sample.json with uploads.log. Count all bytes sent, including the JSON field names.",
            "Compare uploads.conf with the carrier contract. What should happen exactly at the limit and one byte above it? Check which forms were stored.",
        ],
        "How can you tell a simulated transport stall from a size limit? Why would raising the limit until the sample passed leave one risk untested? Compare the rejected request with the oversized response in returns.",
    ),
    "queue": incident(
        "New print jobs return 503",
        "The label printer still has an earlier job. Staff cannot submit new jobs even though the queue answers health checks.",
        "Queue new jobs on :8080 and preserve spool/pending.json. Only the owner may list, access or change the spool. Keep the original process running.",
        "http POST 8080/queue '{\"id\":\"label-7\"}'",
        [
            "Which operation does a new job require that reading an existing label does not?",
            "Compare queue.log with df -h /work. Can the process create a new entry in the same directory as the earlier job?",
            "Compare id, ls -ld spool and ls -l spool. Check directory access for the owner and for everyone else. Retry with a fresh ID without restarting.",
        ],
        "Reading the pending job worked, but its directory denied creation of new files. Which permission belongs to the directory? Explain why changing only the job file or granting access to everyone would leave a problem.",
    ),
    "prices": incident(
        "Shoppers see an old price",
        "The catalog accepted a change for tea from 400 to 450 cents. The storefront still shows 400 with HTTP 200.",
        "Show each new price on the very next read. Keep repeated reads of unchanged prices in cache. Verify both after a cold start.",
        "http 8080/prices/tea",
        [
            "Can you find a successful write and a successful read that disagree about the same product?",
            "Read http 8080/prices/tea, send http POST 8080/prices '{\"id\":\"tea\",\"cents\":520}' and read tea again. Compare prices.log with the last reply. Where did the value come from?",
            "Read prices.conf. Warm the cache before testing another price change. Compare cache_hits in http 8080/prices across two more reads.",
        ],
        "A write updated the catalog while a cached copy kept its earlier value. Why can a reload appear to fix one product? Describe the sequence of requests that exposes a stale read and the observation that rules out disabling the cache.",
    ),
    "rollout": incident(
        "Every fourth order gets a 502",
        "Since the last deployment, some orders fail even though all four replicas report healthy.",
        "Create and read back eight orders on :8080. Send two to each original replica. Preserve the same behaviour on a fresh start.",
        "tail -n 24 rollout.log",
        [
            "Count the failed writes in a complete rotation. Which request is worth comparing with the next success?",
            "Match the peer on each POST with sockets and the four process names in procs.",
            "Compare rollout.conf with the peers that stored new orders. Could all requests succeed while one replica gets no work?",
        ],
        "One of four routes still pointed to a retired listener. How did you distinguish that from an unhealthy replica? Why would a run of eight successes alone be insufficient?",
    ),
    "papers": incident(
        "Invoices disappear in transit",
        "Accounting submitted two invoices. The queue is empty, but the archive contains just one document.",
        "Deliver each new invoice once with the right page count. Recover if the worker stops before or just after writing, including on a fresh start.",
        "http 8080/papers",
        [
            "What does pending count? Which two files would let you compare actual admissions with actual deliveries?",
            "Track invoice-8 across accepted.ndjson, papers.log and delivered.ndjson. Did the broker try again when the worker exited?",
            "Compare two fresh jobs with interrupt set to before and after. Think about when the broker stops retrying and how the archive recognises a repeat.",
        ],
        "The worker acknowledged the job before the archive write. Waiting until commit covers a failure before writing. A crash after writing can cause a duplicate on retry. Which observations proved both cases?",
    ),
    "coupon": incident(
        "A coupon expires an hour early",
        "The east store rejects a discount in the final hour of its advertised day. Checkout returns HTTP 200.",
        "Apply the discount through 23:59:59 and reject it from midnight in each store. Test east (UTC+02) and west (UTC-05), including after a fresh start.",
        'http POST 8080/coupon "$(cat trial.json)"',
        [
            "Does the status code tell you whether the discount was applied? Read the decision in the response.",
            "Compare trial.json and coupon.log. At what instant in UTC does each store reach midnight?",
            "Review the policy in coupon.conf. Can one common cutoff satisfy both stores? Try a second on either side of the boundary.",
        ],
        "Did a clock offset or a boundary comparison drop the last second? Which two UTC times represent the same local midnight in east and west? Why test both at midnight and a second earlier?",
    ),
    "alerts": incident(
        "Missed page at checkout",
        "Three bad minutes in a row went unnoticed. The local pager needs to distinguish incidents from brief spikes.",
        "Page from the third consecutive minute with at least 5% errors. Clear on the first minute below 5%. Verify one local pager acknowledgement per incident and one clear on recovery.",
        "http POST 8080/alerts '{\"id\":\"sample\",\"samples\":[5,5,5,4]}'",
        [
            "Match one firing value to each minute. When should the first true appear?",
            "Compare the sample with two minutes at 20%. Which case should wake someone up?",
            "Read alerts.conf and compare it with http 8080/alerts. Can the rule distinguish a long incident from two short ones?",
        ],
        "Did the percentage, the window or duplicate delivery affect the on-call engineer? Sketch a series that would catch either mistake. When would you page on a single sample?",
    ),
    "latency": incident(
        "The latency report is wrong",
        "Orders went through, but the shift count and p95 disagree with the traffic. You have the original access log.",
        "Publish count and p95_ms in latency.conf for /orders with 2xx and numeric total_ms. Sort numerically and take rank ⌈0.95 × count⌉, starting at 1. Keep the log and seed intact.",
        "http 8080/latency",
        [
            "Which two fields look implausible for a busy shift?",
            "Read the header of access.tsv. Compare a health check, a failed order and a successful order without a duration.",
            "Try awk on a few rows. Check the sort order of 9, 20 and 100 before choosing the rank. Which time includes the whole trip?",
        ],
        "Which values disagreed with the measured traffic? Explain which rows you discarded and why. Can a healthy p95 for successful orders hide a serious customer incident? Name the second metric you would show.",
    ),
    "retries": incident(
        "Nine calls for one quote",
        "During overload, a single quote request reaches the provider nine times. Some writes also time out after committing.",
        "Spend at most two attempts on an overloaded read. Recover from one temporary 503. Make just one call for a healthy read, a permanent 422 or a write with unknown outcome.",
        "http POST 8080/retries '{\"id\":\"quote-7\",\"state\":\"overload\"}'",
        [
            "Is attempts the number of retries or the total calls? Find the same ID in attempts.ndjson.",
            "Use http 8080/retries to see the failure modes. Compare transient with unsafe. Did a timeout prevent a write?",
            "Sketch the calls at each layer in retries.conf. How many times can an outer attempt trigger the entire inner sequence?",
        ],
        "Which layer spent the retry budget? Find the boundaries between client attempts and gateway attempts in the journal. How would deadlines, backoff and jitter change the impact?",
    ),
    "probes": incident(
        "A dependency outage restarts the API",
        "A local supervisor model shows the API bouncing whenever its database is unavailable. The worker still has a heartbeat.",
        "Route traffic only to healthy workers. Request a restart only for a hang. Test startup, a dependency outage, a hang and recovery. Run http 8080/probes to list valid state values. No cluster is required.",
        "http POST 8080/probes '{\"id\":\"api-7\",\"state\":\"dependency\"}'",
        [
            "Read restart and traffic separately. Which decision could make a database outage worse?",
            "Compare heartbeat, live and ready in logs for a dependency failure and a hang. Do the observed signals describe the worker itself?",
            "Map the signals in probes.conf to both actions. Would a worker warming up be safe to send traffic to?",
        ],
        "Did the supervisor use the wrong signal or did the signal measure the wrong service? Compare a dependency outage with a hang. What could go wrong if restarts were disabled?",
    ),
    "deploy": incident(
        "Yesterday’s release is back",
        "Two deployments finished successfully. Production now serves the older build. Replay their completion order locally.",
        "Keep the most recently started job in each environment, regardless of completion order. Allow deliberate rollback. Match the running binary to the chosen build in both environments.",
        "http POST 8080/deploy \"$(cat jobs.json)\"",
        [
            "Which version is active when both jobs finish?",
            "Read jobs.json in completion order. Compare the sequence with start and version. Which clock represents operator intent?",
            "Try a newer job with a lower version. Then interleave jobs in two environments. Could one affect the other?",
        ],
        "Did the release decision or the running build disagree with intent? Explain why sorting by build number blocks a deliberate rollback. Would serialising jobs alone reject an obsolete release?",
    ),
    "ledger": incident(
        "Payments won’t reconcile",
        "The payment ledger stopped opening. Finance kept its confirmed entries and three SQLite snapshots. Restore a separate working copy.",
        "Serve restored.db with every seq and cents pair in confirmed.csv and no extras. Keep the original databases and the CSV intact. Verify a fresh start.",
        "http POST 8080/ledger '{\"id\":\"probe\"}'",
        [
            "Does the API process respond even though the ledger is unreadable?",
            "Compare confirmed.csv with each backup. Inspect one with python -m sqlite3 backup-0900.db 'SELECT * FROM entries'.",
            "Compare the sequence numbers and amounts, including the middle rows. Which file will ledger.conf open after a restart?",
        ],
        "A readable database can still lose a confirmed payment. Which evidence ruled out a gap even when the last number matched? How would you measure data loss and time to recovery in a restore drill?",
    ),
}

PACKS = (advanced_cases, aiops_cases)
for pack in PACKS:
    if CASES.keys() & pack.CASES.keys():
        raise ValueError("Duplicate incident identifier")
    CASES.update(pack.CASES)


if studio.ACTIVE:
    CASES["studio"] = studio.ticket(studio.ACTIVE, "en")


def materials():
    return {field: {key: value for pack in PACKS for key, value in getattr(pack, field).items()}
            for field in ("LESSONS", "RU", "OPENER", "TRANSLATIONS")}
