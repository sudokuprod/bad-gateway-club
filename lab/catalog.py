"""One brief for the shell, host and incident reader."""
import hashlib
import os


def checkout_draw(seed=None):
    """Keep the original draw across a reset, independently of any edits."""
    if seed is None:
        seed = os.environ["BF_DRAW"]
    return hashlib.sha256(seed.encode("ascii")).digest()[0] % 2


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
            "Compare sockets and both .conf files. Check the destination port and the requested host. Apply one change with reload proxy.",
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
        "Stock requests cannot connect",
        "Warehouse staff cannot reserve stock. The client sees a connection failure before any HTTP response.",
        "Restore reservations on :8080 without changing the client. Keep one stock process and a single listening socket. Persist the working configuration.",
        "http 8080/stock",
        [
            "Was the request rejected by HTTP, or did it fail before a handler could run?",
            "Compare the client address with the actual listener and the service log. A running process is only one part of the path.",
            "Read stock.conf. Use reload stock to apply changes. Inspect sockets again, including any previous listener.",
        ],
        "A process can be healthy at an address the client never uses. What kernel evidence shows the old address no longer accepts traffic? Why is an HTTP timeout inconclusive?",
    ),
    "space": incident(
        "Storage stays full after cleanup",
        "An export batch is on hold. Operations removed the old audit log but /work still lacks the required headroom.",
        "Recover at least 110 MiB free on /work. Keep the space process running and each new export visible in audit.log.",
        "df -h /work",
        [
            "Which two measurements would you expect to agree after a cleanup? Compare the same filesystem.",
            "Compare du -sh /work with df -h /work. Look at files for resources that a directory listing misses.",
            "Match the audit destination to a live descriptor. The space service reopens its log on SIGHUP. Check the next write as well as free bytes.",
        ],
        "Removing a name leaves allocated blocks while a process holds the file. Which observation linked them to this worker? Explain how free space can recover while future audit records still disappear.",
    ),
    "events": incident(
        "Open file count keeps climbing",
        "The event collector reports pressure. New scans still arrive, but the readiness probe turns red as file counts rise.",
        "Keep the original collector below 20 open descriptors between batches. Every new event must still reach journal.ndjson.",
        "http 8080/events",
        [
            "What would distinguish more real work from resources retained after work has finished?",
            "Compare files for the events process across requests. Does one destination appear many times? Inspect the journal separately.",
            "Read events.conf. Choose a small handle pool, keep writes enabled and reload events. Send a batch before counting again.",
        ],
        "A lower descriptor count is ambiguous if the collector stopped writing. Which observation proves both bounded growth and continued delivery? How long would you monitor a production fix?",
    ),
    "returns": incident(
        "Return requests get a 502",
        "Support sees Bad Gateway when registering returns. Agents need to know whether they can retry safely.",
        "Create and read back five return orders through :8080. Preserve the orders service contract and verify a fresh start.",
        "http 8080/orders",
        [
            "Could the application have completed a request that looked unsuccessful to the caller?",
            "Compare orders.log and proxy.log for a single POST. Which status did each service return? Check for the order before retrying.",
            "Compare the response header size in proxy.log with header_budget in proxy.conf. Allow enough space within 1–4096 bytes and use reload proxy.",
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
            "Compare id, attempt and sku in dispatch.ndjson. Which field stays the same on a retry but changes for a second order of the same product?",
            "Try http POST 8080/delivery '{\"id\":\"a1\",\"attempt\":\"r1\",\"sku\":\"tea\"}'. Change attempt, then change both id and attempt. Compare dispatch.ndjson before and after a change to delivery.conf and reload delivery.",
        ],
        "The service treated each transport attempt as a new shipment. A successful response alone cannot tell you how many labels printed. Which two orders disprove grouping by SKU? What would have to survive a restart to protect earlier orders?",
    ),
    "uploads": incident(
        "Valid uploads return 413",
        "Small customs forms still arrive. The carrier rejects the attached sample even though it fits the published limit.",
        "Accept and read back JSON bodies up to and including 1024 bytes. Reject larger bodies with 413 and store nothing for them. Preserve this boundary after a cold start.",
        'http POST 8080/uploads "$(cat sample.json)"',
        [
            "What differs between the smallest accepted form and a rejected one?",
            "Try http POST 8080/uploads '{\"id\":\"small\"}'. Compare wc -c sample.json with uploads.log. Count all bytes sent, including the JSON field names.",
            "Compare max_body in uploads.conf with the carrier contract. Apply a change with reload uploads. Probe both sides of the limit.",
        ],
        "The service enforced a smaller request limit than the carrier promised. Why would raising the limit until the sample passed leave one risk untested? Compare the rejected request with the oversized response in returns.",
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
            "Compare the cache options in prices.conf. After reload prices, read tea once before testing a new update. Watch cache_hits in http 8080/prices during two more reads.",
        ],
        "A write updated the catalog while a cached copy kept its earlier value. Why can a reload appear to fix one product? Describe the sequence of requests that exposes a stale read and the observation that rules out disabling the cache.",
    ),
}
