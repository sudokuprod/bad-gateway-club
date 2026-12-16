// Recorded synthetic checks. Regenerate with tests/samples.py.
const INCIDENTS = {
  "checkout": {
    "title": "Checkout returns 502",
    "impact": "Customers cannot place orders. The proxy returns 502 Bad Gateway.",
    "goal": "Create and read back five orders through :8080. Keep both services running and the saved settings ready for a cold start.",
    "probe": "http 8080/orders",
    "hints": [
      "Which hop answered the customer? Find an independent way to tell whether orders is healthy.",
      "Compare the two logs for one request. Did the downstream application receive a connection?",
      "Compare sockets and both .conf files. Which process reads each setting? How will you tell whether its running configuration changed?"
    ],
    "review": "Compare a refused connection with a connection closed by the application. Which did you see? Explain why the other explanation fails and why a healthy proxy can still lose an order."
  },
  "rates": {
    "title": "Shipping quotes return 503",
    "impact": "Customers in the north region cannot see shipping prices. The rates process still responds to health probes.",
    "goal": "Serve the north region on :8080 and accept new quotes. Keep the original process and settings. Only the owner may read the region file.",
    "probe": "http 8080/rates",
    "hints": [
      "Does the health probe need the same data as a quote?",
      "Read the failure in rates.log. Distinguish an absent file from an unreadable or malformed one.",
      "Compare id, procs and ls -l zone.ini. Grant only what the service needs. Each request reads the file again."
    ],
    "review": "The health route skips the region lookup. Which log entry distinguished access failure from bad data? What risk remains if you restore reads for every local account?"
  },
  "stock": {
    "title": "Stock requests cannot connect",
    "impact": "Warehouse staff cannot reserve stock. The client sees a connection failure before any HTTP response.",
    "goal": "Restore reservations on :8080 without changing the client. Keep one stock process and a single listening socket. Persist the working configuration.",
    "probe": "http 8080/stock",
    "hints": [
      "Was the request rejected by HTTP, or did it fail before a handler could run?",
      "Compare the client address with the actual listener and the service log. A running process is only one part of the path.",
      "Compare stock.conf with sockets. Predict what should happen to the previous listener when the change takes effect."
    ],
    "review": "A process can be healthy at an address the client never uses. What kernel evidence shows the old address no longer accepts traffic? Why is an HTTP timeout inconclusive?"
  },
  "space": {
    "title": "Storage stays full after cleanup",
    "impact": "An export batch is on hold. Operations removed the old audit log but /work still lacks the required headroom.",
    "goal": "Recover at least 110 MiB free on /work. Keep the space process running and each new export visible in audit.log.",
    "probe": "df -h /work",
    "hints": [
      "Which two measurements would you expect to agree after a cleanup? Compare the same filesystem.",
      "Compare du -sh /work with df -h /work. Look at files for resources that a directory listing misses.",
      "Compare the audit destination in files with the visible log. Which action in guide lets the same process refresh its open files? Check a new export too."
    ],
    "review": "Removing a name leaves allocated blocks while a process holds the file. Which observation linked them to this worker? Explain how free space can recover while future audit records still disappear."
  },
  "events": {
    "title": "Open file count keeps climbing",
    "impact": "The event collector reports pressure. New scans still arrive, but the readiness probe turns red as file counts rise.",
    "goal": "Keep the original collector below 20 open descriptors between batches. Every new event must still reach journal.ndjson.",
    "probe": "http 8080/events",
    "hints": [
      "What would distinguish more real work from resources retained after work has finished?",
      "Compare files for the events process across requests. Does one destination appear many times? Inspect the journal separately.",
      "Read events.conf. Which setting affects what the process keeps open? Compare descriptor counts and delivered IDs before and after a batch."
    ],
    "review": "A lower descriptor count is ambiguous if the collector stopped writing. Which observation proves both bounded growth and continued delivery? How long would you monitor a production fix?"
  },
  "returns": {
    "title": "Return requests get a 502",
    "impact": "Support sees Bad Gateway when registering returns. Agents need to know whether they can retry safely.",
    "goal": "Create and read back five returns through :8080 with JSON bodies up to 4096 bytes. Preserve the orders.local host contract. Repeat with fresh processes.",
    "probe": "http 8080/orders",
    "hints": [
      "Could the application have completed a request that looked unsuccessful to the caller?",
      "Compare orders.log and proxy.log for a single POST. Which status did each service return? Check for the order before retrying.",
      "Compare proxy.log for a short request and one with a longer comment. Which limit in proxy.conf applies to the reply? Check more than one size."
    ],
    "review": "Orders accepted the return. The response included a long list of return rules, and the proxy rejected the response headers. What evidence ruled out a connection failure? How would you prevent a duplicate return after an ambiguous error?"
  },
  "delivery": {
    "title": "One order ships twice",
    "impact": "A courier retried a parcel request after losing the reply. The warehouse printed two labels for the same order.",
    "goal": "Ship once per order ID, even across retries with new attempt IDs. Two orders for the same SKU must both ship. Keep the saved settings ready for a cold start.",
    "probe": "tail dispatch.ndjson",
    "hints": [
      "How many requests should a retry produce? How many warehouse instructions?",
      "Compare id, attempt and sku in dispatch.ndjson. Which field stays the same on a retry but changes for a second order of the same product?",
      "Try http POST 8080/delivery '{\"id\":\"a1\",\"attempt\":\"r1\",\"sku\":\"tea\"}'. Change attempt, then change both id and attempt. Compare dispatch.ndjson with the policy in delivery.conf."
    ],
    "review": "The service treated each transport attempt as a new shipment. A successful response alone cannot tell you how many labels printed. Which two orders disprove grouping by SKU? What would have to survive a restart to protect earlier orders?"
  },
  "uploads": {
    "title": "Valid uploads return 413",
    "impact": "Small customs forms still arrive. The carrier rejects the attached sample even though it fits the published limit.",
    "goal": "Accept and read back JSON bodies up to and including 1024 bytes. Reject larger bodies with 413 and store nothing for them. Preserve this boundary after a cold start.",
    "probe": "http POST 8080/uploads \"$(cat sample.json)\"",
    "hints": [
      "What differs between the smallest accepted form and a rejected one?",
      "Try http POST 8080/uploads '{\"id\":\"small\"}'. Compare wc -c sample.json with uploads.log. Count all bytes sent, including the JSON field names.",
      "Compare uploads.conf with the carrier contract. What should happen exactly at the limit and one byte above it? Check which forms were stored."
    ],
    "review": "The service enforced a smaller request limit than the carrier promised. Why would raising the limit until the sample passed leave one risk untested? Compare the rejected request with the oversized response in returns."
  },
  "queue": {
    "title": "New print jobs return 503",
    "impact": "The label printer still has an earlier job. Staff cannot submit new jobs even though the queue answers health checks.",
    "goal": "Queue new jobs on :8080 and preserve spool/pending.json. Only the owner may list, access or change the spool. Keep the original process running.",
    "probe": "http POST 8080/queue '{\"id\":\"label-7\"}'",
    "hints": [
      "Which operation does a new job require that reading an existing label does not?",
      "Compare queue.log with df -h /work. Can the process create a new entry in the same directory as the earlier job?",
      "Compare id, ls -ld spool and ls -l spool. Check directory access for the owner and for everyone else. Retry with a fresh ID without restarting."
    ],
    "review": "Reading the pending job worked, but its directory denied creation of new files. Which permission belongs to the directory? Explain why changing only the job file or granting access to everyone would leave a problem."
  },
  "prices": {
    "title": "Shoppers see an old price",
    "impact": "The catalog accepted a change for tea from 400 to 450 cents. The storefront still shows 400 with HTTP 200.",
    "goal": "Show each new price on the very next read. Keep repeated reads of unchanged prices in cache. Verify both after a cold start.",
    "probe": "http 8080/prices/tea",
    "hints": [
      "Can you find a successful write and a successful read that disagree about the same product?",
      "Read http 8080/prices/tea, send http POST 8080/prices '{\"id\":\"tea\",\"cents\":520}' and read tea again. Compare prices.log with the last reply. Where did the value come from?",
      "Read prices.conf. Warm the cache before testing another price change. Compare cache_hits in http 8080/prices across two more reads."
    ],
    "review": "A write updated the catalog while a cached copy kept its earlier value. Why can a reload appear to fix one product? Describe the sequence of requests that exposes a stale read and the observation that rules out disabling the cache."
  },
  "rollout": {
    "title": "Every fourth order gets a 502",
    "impact": "Since the last deployment, some orders fail even though all four replicas report healthy.",
    "goal": "Create and read back eight orders on :8080. Send two to each original replica. Preserve the same behaviour on a fresh start.",
    "probe": "tail -n 24 rollout.log",
    "hints": [
      "Count the failed writes in a complete rotation. Which request is worth comparing with the next success?",
      "Match the peer on each POST with sockets and the four process names in procs.",
      "Compare rollout.conf with the peers that stored new orders. Could all requests succeed while one replica gets no work?"
    ],
    "review": "One of four routes still pointed to a retired listener. How did you distinguish that from an unhealthy replica? Why would a run of eight successes alone be insufficient?"
  },
  "papers": {
    "title": "Invoices disappear in transit",
    "impact": "Accounting submitted two invoices. The queue is empty, but the archive contains just one document.",
    "goal": "Deliver each new invoice once with the right page count. Recover if the worker stops before or just after writing, including on a fresh start.",
    "probe": "http 8080/papers",
    "hints": [
      "What does pending count? Which two files would let you compare actual admissions with actual deliveries?",
      "Track invoice-8 across accepted.ndjson, papers.log and delivered.ndjson. Did the broker try again when the worker exited?",
      "Compare two fresh jobs with interrupt set to before and after. Think about when the broker stops retrying and how the archive recognises a repeat."
    ],
    "review": "The worker acknowledged the job before the archive write. Waiting until commit covers a failure before writing. A crash after writing can cause a duplicate on retry. Which observations proved both cases?"
  },
  "coupon": {
    "title": "A coupon expires an hour early",
    "impact": "The east store rejects a discount in the final hour of its advertised day. Checkout returns HTTP 200.",
    "goal": "Apply the discount through 23:59:59 and reject it from midnight in each store. Test east (UTC+02) and west (UTC-05), including after a fresh start.",
    "probe": "http POST 8080/coupon \"$(cat trial.json)\"",
    "hints": [
      "Does the status code tell you whether the discount was applied? Read the decision in the response.",
      "Compare trial.json and coupon.log. At what instant in UTC does each store reach midnight?",
      "Review the policy in coupon.conf. Can one common cutoff satisfy both stores? Try a second on either side of the boundary."
    ],
    "review": "A common warehouse cutoff dropped the last hour for east. Which two UTC times represent the same local midnight in east and west? Why test both at midnight and a second earlier?"
  },
  "alerts": {
    "title": "Missed page at checkout",
    "impact": "Three bad minutes in a row went unnoticed. A short spike woke the team later that night.",
    "goal": "Page from the third consecutive minute with at least 5% errors. Clear on the first minute below 5%. Each replay starts a new series.",
    "probe": "http POST 8080/alerts '{\"id\":\"sample\",\"samples\":[5,5,5,4]}'",
    "hints": [
      "Match one firing value to each minute. When should the first true appear?",
      "Compare the sample with two minutes at 20%. Which case should wake someone up?",
      "Read alerts.conf and compare it with http 8080/alerts. Can the rule distinguish a long incident from two short ones?"
    ],
    "review": "One threshold missed a sustained fault. The short window also let brief spikes through. Sketch a series that would catch either mistake. When would you page on a single sample?"
  },
  "latency": {
    "title": "The latency report is empty",
    "impact": "Orders went through, but the shift report shows zero requests and a p95 of zero. You have the original access log.",
    "goal": "Publish count and p95_ms in latency.conf for /orders with 2xx and numeric total_ms. Sort numerically and take rank \u23080.95 \u00d7 count\u2309, starting at 1. Keep the log and seed intact.",
    "probe": "http 8080/latency",
    "hints": [
      "Which two fields look implausible for a busy shift?",
      "Read the header of access.tsv. Compare a health check, a failed order and a successful order without a duration.",
      "Try awk on a few rows. Check the sort order of 9, 20 and 100 before choosing the rank. Which time includes the whole trip?"
    ],
    "review": "The report had lost both measurements. Explain which rows you discarded and why. Can a healthy p95 for successful orders hide a serious customer incident? Name the second metric you would show."
  },
  "retries": {
    "title": "Nine calls for one quote",
    "impact": "During overload, a single quote request reaches the provider nine times. Some writes also time out after committing.",
    "goal": "Spend at most two attempts on an overloaded read. Recover from one temporary 503. Make just one call for a healthy read, a permanent 422 or a write with unknown outcome.",
    "probe": "http POST 8080/retries '{\"id\":\"quote-7\",\"state\":\"overload\"}'",
    "hints": [
      "Is attempts the number of retries or the total calls? Find the same ID in attempts.ndjson.",
      "Use http 8080/retries to see the failure modes. Compare transient with unsafe. Did a timeout prevent a write?",
      "Sketch the calls at each layer in retries.conf. How many times can an outer attempt trigger the entire inner sequence?"
    ],
    "review": "Two independent retry loops multiplied the load. Compare the attempt journal for a transient read and an uncertain write. Where would you put a deadline, backoff and jitter in production?"
  },
  "probes": {
    "title": "A dependency outage restarts the API",
    "impact": "A local supervisor model shows the API bouncing whenever its database is unavailable. The worker still has a heartbeat.",
    "goal": "Route traffic only to healthy workers. Request a restart only for a hang. Test startup, a dependency outage, a hang and recovery. No cluster is required.",
    "probe": "http POST 8080/probes '{\"id\":\"api-7\",\"state\":\"dependency\"}'",
    "hints": [
      "Read restart and traffic separately. Which decision could make a database outage worse?",
      "Compare live and ready in logs for a dependency failure and a hang.",
      "Map the signals in probes.conf to both actions. Would a worker warming up be safe to send traffic to?"
    ],
    "review": "A recoverable dependency failure triggered a restart, while a heartbeat alone admitted traffic. Explain why disabling restarts is dangerous. How would a slow startup change a Kubernetes probe design?"
  },
  "deploy": {
    "title": "Yesterday\u2019s release is back",
    "impact": "Two deployments finished successfully. Production now serves the older build. Replay their completion order locally.",
    "goal": "Keep the most recently started job in each environment, regardless of completion order. Allow a newer job to roll back to an older version.",
    "probe": "http POST 8080/deploy \"$(cat jobs.json)\"",
    "hints": [
      "Which version is active when both jobs finish?",
      "Read jobs.json in completion order. Compare the sequence with start and version. Which clock represents operator intent?",
      "Try a newer job with a lower version. Then interleave jobs in two environments. Could one affect the other?"
    ],
    "review": "The last writer undid a newer deployment. Explain why sorting by build number blocks a deliberate rollback. Would serialising jobs alone reject an obsolete release?"
  },
  "ledger": {
    "title": "Payments won\u2019t reconcile",
    "impact": "The payment ledger stopped opening. Finance kept its confirmed entries and three SQLite snapshots. Restore a separate working copy.",
    "goal": "Serve restored.db with every seq and cents pair in confirmed.csv and no extras. Keep the original databases and the CSV intact. Verify a fresh start.",
    "probe": "http POST 8080/ledger '{\"id\":\"probe\"}'",
    "hints": [
      "Does the API process respond even though the ledger is unreadable?",
      "Compare confirmed.csv with each backup. Inspect one with python -m sqlite3 backup-0900.db 'SELECT * FROM entries'.",
      "Compare the sequence numbers and amounts, including the middle rows. Which file will ledger.conf open after a restart?"
    ],
    "review": "A readable database can still lose a confirmed payment. Which evidence ruled out a gap even when the last number matched? How would you measure data loss and time to recovery in a restore drill?"
  }
};
const SAMPLES = {
  "checkout": [
    {
      "case": "checkout",
      "checkedAt": "2026-12-16T15:59:50+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /orders via :8080 \u00b7 502"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": false,
          "detail": "Saved settings cannot restore the required route on a fresh start"
        },
        {
          "name": "Order integrity",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /orders returned 502"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T15:59:49+00:00",
          "kind": "start",
          "text": "Checkout returns 502"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        }
      ]
    },
    {
      "case": "checkout",
      "checkedAt": "2026-12-16T15:59:53+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /orders via :8080 \u00b7 200"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": true,
          "detail": "5/5 created and read back with distinct payloads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "New order read through a fresh proxy and directly from a fresh application"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T15:59:49+00:00",
          "kind": "start",
          "text": "Checkout returns 502"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:50+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:52+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:52+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T15:59:52+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:53+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T15:59:53+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T15:59:53+00:00",
          "kind": "restored",
          "text": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "rates": [
    {
      "case": "rates",
      "checkedAt": "2026-12-16T16:00:03+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /rates via :8080 \u00b7 503"
        },
        {
          "name": "Region policy",
          "ok": false,
          "detail": "Original north settings, owner-only read or read/write required"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /rates returned 503"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:02+00:00",
          "kind": "start",
          "text": "Shipping quotes return 503"
        },
        {
          "at": "2026-12-16T16:00:03+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 503 \u00b7 0/5 transactions verified"
        }
      ]
    },
    {
      "case": "rates",
      "checkedAt": "2026-12-16T16:00:03+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /rates via :8080 \u00b7 200"
        },
        {
          "name": "Region policy",
          "ok": true,
          "detail": "Original north settings, owner-only read or read/write required"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "5/5 created and read back with distinct payloads"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:02+00:00",
          "kind": "start",
          "text": "Shipping quotes return 503"
        },
        {
          "at": "2026-12-16T16:00:03+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 503 \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:03+00:00",
          "kind": "check",
          "text": "GET /rates via :8080 \u00b7 200 \u00b7 5/5 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:03+00:00",
          "kind": "restored",
          "text": "GET /rates via :8080 \u00b7 200 \u00b7 5/5 transactions verified"
        }
      ]
    }
  ],
  "stock": [
    {
      "case": "stock",
      "checkedAt": "2026-12-16T16:00:05+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /stock via :8080 \u00b7 ConnectionRefusedError"
        },
        {
          "name": "Single listener",
          "ok": false,
          "detail": "1 TCP listener(s) \u00b7 client endpoint absent"
        },
        {
          "name": "Saved endpoint",
          "ok": false,
          "detail": "Saved settings cannot restore :8080 on a fresh start"
        },
        {
          "name": "Service continuity",
          "ok": false,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /stock returned ConnectionRefusedError"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:05+00:00",
          "kind": "start",
          "text": "Stock requests cannot connect"
        },
        {
          "at": "2026-12-16T16:00:05+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        }
      ]
    },
    {
      "case": "stock",
      "checkedAt": "2026-12-16T16:00:06+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /stock via :8080 \u00b7 200"
        },
        {
          "name": "Single listener",
          "ok": true,
          "detail": "Kernel TCP listeners: [8080]"
        },
        {
          "name": "Saved endpoint",
          "ok": true,
          "detail": "Client contract \u00b7 :8080"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "5/5 created and read back with distinct payloads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "A fresh stock process created and read back a new reservation"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:05+00:00",
          "kind": "start",
          "text": "Stock requests cannot connect"
        },
        {
          "at": "2026-12-16T16:00:05+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:06+00:00",
          "kind": "check",
          "text": "GET /stock via :8080 \u00b7 ConnectionRefusedError \u00b7 0/5 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:06+00:00",
          "kind": "reload",
          "text": "stock \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:06+00:00",
          "kind": "restored",
          "text": "GET /stock via :8080 \u00b7 200 \u00b7 5/5 transactions verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "space": [
    {
      "case": "space",
      "checkedAt": "2026-12-16T16:00:09+00:00",
      "checks": [
        {
          "name": "Export headroom",
          "ok": false,
          "detail": "79 MiB available \u00b7 need 110 MiB"
        },
        {
          "name": "Live audit trail",
          "ok": false,
          "detail": "New exports need a continuous visible audit trail"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original export process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "4/4 created and read back with distinct payloads"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:09+00:00",
          "kind": "start",
          "text": "Storage stays full after cleanup"
        },
        {
          "at": "2026-12-16T16:00:09+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        }
      ]
    },
    {
      "case": "space",
      "checkedAt": "2026-12-16T16:00:10+00:00",
      "checks": [
        {
          "name": "Export headroom",
          "ok": true,
          "detail": "127 MiB available \u00b7 need 110 MiB"
        },
        {
          "name": "Live audit trail",
          "ok": true,
          "detail": "6/6 new ids in audit.log \u00b7 0 MiB unlinked"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original export process must serve requests"
        },
        {
          "name": "Write and read",
          "ok": true,
          "detail": "4/4 created and read back with distinct payloads"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:09+00:00",
          "kind": "start",
          "text": "Storage stays full after cleanup"
        },
        {
          "at": "2026-12-16T16:00:09+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:10+00:00",
          "kind": "check",
          "text": "79 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        },
        {
          "at": "2026-12-16T16:00:10+00:00",
          "kind": "reload",
          "text": "space \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:10+00:00",
          "kind": "restored",
          "text": "127 MiB available \u00b7 need 110 MiB \u00b7 4/4 transactions verified"
        }
      ]
    }
  ],
  "events": [
    {
      "case": "events",
      "checkedAt": "2026-12-16T16:00:12+00:00",
      "checks": [
        {
          "name": "Collector pressure",
          "ok": false,
          "detail": "34 open descriptors \u00b7 GET /events \u00b7 503"
        },
        {
          "name": "Event delivery",
          "ok": true,
          "detail": "30/30 new ids in journal.ndjson"
        },
        {
          "name": "Descriptor trend",
          "ok": false,
          "detail": "After batches of ten \u00b7 [44, 54, 64]"
        },
        {
          "name": "Collector continuity",
          "ok": false,
          "detail": "Original collector ready with bounded retention and writes enabled"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:12+00:00",
          "kind": "start",
          "text": "Open file count keeps climbing"
        },
        {
          "at": "2026-12-16T16:00:12+00:00",
          "kind": "check",
          "text": "34 open descriptors \u00b7 GET /events \u00b7 503 \u00b7 30/30 events delivered"
        }
      ]
    },
    {
      "case": "events",
      "checkedAt": "2026-12-16T16:00:14+00:00",
      "checks": [
        {
          "name": "Collector pressure",
          "ok": true,
          "detail": "6 open descriptors \u00b7 GET /events \u00b7 200"
        },
        {
          "name": "Event delivery",
          "ok": true,
          "detail": "30/30 new ids in journal.ndjson"
        },
        {
          "name": "Descriptor trend",
          "ok": true,
          "detail": "After batches of ten \u00b7 [6, 6, 6]"
        },
        {
          "name": "Collector continuity",
          "ok": true,
          "detail": "Original collector ready with bounded retention and writes enabled"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:12+00:00",
          "kind": "start",
          "text": "Open file count keeps climbing"
        },
        {
          "at": "2026-12-16T16:00:12+00:00",
          "kind": "check",
          "text": "34 open descriptors \u00b7 GET /events \u00b7 503 \u00b7 30/30 events delivered"
        },
        {
          "at": "2026-12-16T16:00:12+00:00",
          "kind": "reload",
          "text": "events \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:13+00:00",
          "kind": "check",
          "text": "6 open descriptors \u00b7 GET /events \u00b7 200 \u00b7 Event delivery incomplete"
        },
        {
          "at": "2026-12-16T16:00:13+00:00",
          "kind": "reload",
          "text": "events \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:14+00:00",
          "kind": "restored",
          "text": "6 open descriptors \u00b7 GET /events \u00b7 200 \u00b7 30/30 events delivered"
        }
      ]
    }
  ],
  "returns": [
    {
      "case": "returns",
      "checkedAt": "2026-12-16T16:00:16+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": false,
          "detail": "GET /orders via :8080 \u00b7 502"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": false,
          "detail": "0/5 complete \u00b7 POST /orders returned 502"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:16+00:00",
          "kind": "start",
          "text": "Return requests get a 502"
        },
        {
          "at": "2026-12-16T16:00:16+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        }
      ]
    },
    {
      "case": "returns",
      "checkedAt": "2026-12-16T16:00:18+00:00",
      "checks": [
        {
          "name": "Customer request",
          "ok": true,
          "detail": "GET /orders via :8080 \u00b7 200"
        },
        {
          "name": "Service path",
          "ok": true,
          "detail": "Direct read \u00b7 200 \u00b7 both original listeners required"
        },
        {
          "name": "Saved route",
          "ok": true,
          "detail": "Route matches the service"
        },
        {
          "name": "Order integrity",
          "ok": true,
          "detail": "5/5 created and read back with distinct payloads"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "New order read through a fresh proxy and directly from a fresh application"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:16+00:00",
          "kind": "start",
          "text": "Return requests get a 502"
        },
        {
          "at": "2026-12-16T16:00:16+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T16:00:16+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:17+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T16:00:17+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:17+00:00",
          "kind": "check",
          "text": "GET /orders via :8080 \u00b7 502 \u00b7 0/5 orders verified"
        },
        {
          "at": "2026-12-16T16:00:17+00:00",
          "kind": "reload",
          "text": "proxy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:18+00:00",
          "kind": "restored",
          "text": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "delivery": [
    {
      "case": "delivery",
      "checkedAt": "2026-12-16T16:00:21+00:00",
      "checks": [
        {
          "name": "Customer delivery",
          "ok": false,
          "detail": "2 shipments for one order \u00b7 retry HTTP 201"
        },
        {
          "name": "Independent orders",
          "ok": false,
          "detail": "Second order for the same SKU \u00b7 HTTP 201 \u00b7 retry 201"
        },
        {
          "name": "Original receipts",
          "ok": false,
          "detail": "Both receipts must match their first submission"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "start",
          "text": "One order ships twice"
        },
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "check",
          "text": "2 shipments for one order \u00b7 retry HTTP 201"
        }
      ]
    },
    {
      "case": "delivery",
      "checkedAt": "2026-12-16T16:00:22+00:00",
      "checks": [
        {
          "name": "Customer delivery",
          "ok": true,
          "detail": "1 shipment for one order \u00b7 retry HTTP 200"
        },
        {
          "name": "Independent orders",
          "ok": true,
          "detail": "Second order for the same SKU \u00b7 HTTP 201 \u00b7 retry 200"
        },
        {
          "name": "Original receipts",
          "ok": true,
          "detail": "Both receipts must match their first submission"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh delivery process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "start",
          "text": "One order ships twice"
        },
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "check",
          "text": "2 shipments for one order \u00b7 retry HTTP 201"
        },
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "reload",
          "text": "delivery \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:21+00:00",
          "kind": "check",
          "text": "1 shipment for one order \u00b7 retry HTTP 200"
        },
        {
          "at": "2026-12-16T16:00:22+00:00",
          "kind": "reload",
          "text": "delivery \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:22+00:00",
          "kind": "restored",
          "text": "1 shipment for one order \u00b7 retry HTTP 200 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "uploads": [
    {
      "case": "uploads",
      "checkedAt": "2026-12-16T16:00:24+00:00",
      "checks": [
        {
          "name": "Customer upload",
          "ok": false,
          "detail": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        },
        {
          "name": "Smaller forms",
          "ok": false,
          "detail": "Read back 128 and 1023 byte forms"
        },
        {
          "name": "Oversized forms",
          "ok": true,
          "detail": "1025 and 2048 bytes \u00b7 HTTP 413 and 413 \u00b7 neither may be stored"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:24+00:00",
          "kind": "start",
          "text": "Valid uploads return 413"
        },
        {
          "at": "2026-12-16T16:00:24+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        }
      ]
    },
    {
      "case": "uploads",
      "checkedAt": "2026-12-16T16:00:25+00:00",
      "checks": [
        {
          "name": "Customer upload",
          "ok": true,
          "detail": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads"
        },
        {
          "name": "Smaller forms",
          "ok": true,
          "detail": "Read back 128 and 1023 byte forms"
        },
        {
          "name": "Oversized forms",
          "ok": true,
          "detail": "1025 and 2048 bytes \u00b7 HTTP 413 and 413 \u00b7 neither may be stored"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh uploads process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:24+00:00",
          "kind": "start",
          "text": "Valid uploads return 413"
        },
        {
          "at": "2026-12-16T16:00:24+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 413 \u00b7 POST /uploads"
        },
        {
          "at": "2026-12-16T16:00:24+00:00",
          "kind": "reload",
          "text": "uploads \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:25+00:00",
          "kind": "check",
          "text": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads"
        },
        {
          "at": "2026-12-16T16:00:25+00:00",
          "kind": "reload",
          "text": "uploads \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:25+00:00",
          "kind": "restored",
          "text": "1024 bytes \u00b7 HTTP 201 \u00b7 POST /uploads \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "queue": [
    {
      "case": "queue",
      "checkedAt": "2026-12-16T16:00:27+00:00",
      "checks": [
        {
          "name": "Print jobs",
          "ok": false,
          "detail": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        },
        {
          "name": "Spool access",
          "ok": false,
          "detail": "Only the owner may list, traverse and write to the spool"
        },
        {
          "name": "Earlier job",
          "ok": true,
          "detail": "Original private print job required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:27+00:00",
          "kind": "start",
          "text": "New print jobs return 503"
        },
        {
          "at": "2026-12-16T16:00:27+00:00",
          "kind": "check",
          "text": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        }
      ]
    },
    {
      "case": "queue",
      "checkedAt": "2026-12-16T16:00:28+00:00",
      "checks": [
        {
          "name": "Print jobs",
          "ok": true,
          "detail": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        },
        {
          "name": "Spool access",
          "ok": true,
          "detail": "Only the owner may list, traverse and write to the spool"
        },
        {
          "name": "Earlier job",
          "ok": true,
          "detail": "Original private print job required"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:27+00:00",
          "kind": "start",
          "text": "New print jobs return 503"
        },
        {
          "at": "2026-12-16T16:00:27+00:00",
          "kind": "check",
          "text": "0/4 jobs queued \u00b7 HTTP 503 \u00b7 POST /queue"
        },
        {
          "at": "2026-12-16T16:00:28+00:00",
          "kind": "check",
          "text": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        },
        {
          "at": "2026-12-16T16:00:28+00:00",
          "kind": "restored",
          "text": "4/4 jobs queued \u00b7 HTTP 201 \u00b7 POST /queue"
        }
      ]
    }
  ],
  "prices": [
    {
      "case": "prices",
      "checkedAt": "2026-12-16T16:01:04+00:00",
      "checks": [
        {
          "name": "Storefront price",
          "ok": false,
          "detail": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        },
        {
          "name": "Repeat read",
          "ok": true,
          "detail": "Cache hit on the unchanged price"
        },
        {
          "name": "Another product",
          "ok": false,
          "detail": "Fresh product must reflect its own price change"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "start",
          "text": "Shoppers see an old price"
        },
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        }
      ]
    },
    {
      "case": "prices",
      "checkedAt": "2026-12-16T16:01:05+00:00",
      "checks": [
        {
          "name": "Storefront price",
          "ok": true,
          "detail": "HTTP 200 \u00b7 current price \u00b7 first read after update"
        },
        {
          "name": "Repeat read",
          "ok": true,
          "detail": "Cache hit on the unchanged price"
        },
        {
          "name": "Another product",
          "ok": true,
          "detail": "Fresh product must reflect its own price change"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh prices process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "start",
          "text": "Shoppers see an old price"
        },
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 400 cents \u00b7 expected 450 \u00b7 first read after update"
        },
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "reload",
          "text": "prices \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:01:04+00:00",
          "kind": "check",
          "text": "HTTP 200 \u00b7 current price \u00b7 first read after update"
        },
        {
          "at": "2026-12-16T16:01:05+00:00",
          "kind": "reload",
          "text": "prices \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:01:05+00:00",
          "kind": "restored",
          "text": "HTTP 200 \u00b7 current price \u00b7 first read after update \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "rollout": [
    {
      "case": "rollout",
      "checkedAt": "2026-12-16T16:00:30+00:00",
      "checks": [
        {
          "name": "Checkout batch",
          "ok": false,
          "detail": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        },
        {
          "name": "Replica coverage",
          "ok": false,
          "detail": "Verified orders per replica \u00b7 [0, 2, 2, 2]"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Replica continuity",
          "ok": true,
          "detail": "All four original replicas must keep serving"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:30+00:00",
          "kind": "start",
          "text": "Every fourth order gets a 502"
        },
        {
          "at": "2026-12-16T16:00:30+00:00",
          "kind": "check",
          "text": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        }
      ]
    },
    {
      "case": "rollout",
      "checkedAt": "2026-12-16T16:00:32+00:00",
      "checks": [
        {
          "name": "Checkout batch",
          "ok": true,
          "detail": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0"
        },
        {
          "name": "Replica coverage",
          "ok": true,
          "detail": "Verified orders per replica \u00b7 [2, 2, 2, 2]"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Replica continuity",
          "ok": true,
          "detail": "All four original replicas must keep serving"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh rollout process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:30+00:00",
          "kind": "start",
          "text": "Every fourth order gets a 502"
        },
        {
          "at": "2026-12-16T16:00:30+00:00",
          "kind": "check",
          "text": "6/8 orders read back \u00b7 HTTP 502 \u00d7 2"
        },
        {
          "at": "2026-12-16T16:00:31+00:00",
          "kind": "reload",
          "text": "rollout \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:31+00:00",
          "kind": "check",
          "text": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0"
        },
        {
          "at": "2026-12-16T16:00:31+00:00",
          "kind": "reload",
          "text": "rollout \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:32+00:00",
          "kind": "restored",
          "text": "8/8 orders read back \u00b7 HTTP 502 \u00d7 0 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "papers": [
    {
      "case": "papers",
      "checkedAt": "2026-12-16T16:00:35+00:00",
      "checks": [
        {
          "name": "Document delivery",
          "ok": false,
          "detail": "2/3 documents delivered \u00b7 3 accepted"
        },
        {
          "name": "Unique output",
          "ok": false,
          "detail": "2 output records for three documents"
        },
        {
          "name": "Worker recovery",
          "ok": false,
          "detail": "Two interrupted jobs must recover and the queue must drain"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:34+00:00",
          "kind": "start",
          "text": "Invoices disappear in transit"
        },
        {
          "at": "2026-12-16T16:00:35+00:00",
          "kind": "check",
          "text": "2/3 documents delivered \u00b7 3 accepted"
        }
      ]
    },
    {
      "case": "papers",
      "checkedAt": "2026-12-16T16:00:36+00:00",
      "checks": [
        {
          "name": "Document delivery",
          "ok": true,
          "detail": "3/3 documents delivered \u00b7 3 accepted"
        },
        {
          "name": "Unique output",
          "ok": true,
          "detail": "3 output records for three documents"
        },
        {
          "name": "Worker recovery",
          "ok": true,
          "detail": "Two interrupted jobs must recover and the queue must drain"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh papers process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:34+00:00",
          "kind": "start",
          "text": "Invoices disappear in transit"
        },
        {
          "at": "2026-12-16T16:00:35+00:00",
          "kind": "check",
          "text": "2/3 documents delivered \u00b7 3 accepted"
        },
        {
          "at": "2026-12-16T16:00:35+00:00",
          "kind": "reload",
          "text": "papers \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:35+00:00",
          "kind": "check",
          "text": "3/3 documents delivered \u00b7 3 accepted"
        },
        {
          "at": "2026-12-16T16:00:35+00:00",
          "kind": "reload",
          "text": "papers \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:36+00:00",
          "kind": "restored",
          "text": "3/3 documents delivered \u00b7 3 accepted \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "coupon": [
    {
      "case": "coupon",
      "checkedAt": "2026-12-16T16:00:39+00:00",
      "checks": [
        {
          "name": "Final second",
          "ok": false,
          "detail": "East store \u00b7 missing discount at 23:59:59"
        },
        {
          "name": "East cutoff",
          "ok": false,
          "detail": "4/6 correct decisions \u00b7 UTC+02"
        },
        {
          "name": "West cutoff",
          "ok": false,
          "detail": "4/6 correct decisions \u00b7 UTC-05"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:39+00:00",
          "kind": "start",
          "text": "A coupon expires an hour early"
        },
        {
          "at": "2026-12-16T16:00:39+00:00",
          "kind": "check",
          "text": "East store \u00b7 missing discount at 23:59:59"
        }
      ]
    },
    {
      "case": "coupon",
      "checkedAt": "2026-12-16T16:00:40+00:00",
      "checks": [
        {
          "name": "Final second",
          "ok": true,
          "detail": "East store \u00b7 discount applied at 23:59:59"
        },
        {
          "name": "East cutoff",
          "ok": true,
          "detail": "6/6 correct decisions \u00b7 UTC+02"
        },
        {
          "name": "West cutoff",
          "ok": true,
          "detail": "6/6 correct decisions \u00b7 UTC-05"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh coupon process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:39+00:00",
          "kind": "start",
          "text": "A coupon expires an hour early"
        },
        {
          "at": "2026-12-16T16:00:39+00:00",
          "kind": "check",
          "text": "East store \u00b7 missing discount at 23:59:59"
        },
        {
          "at": "2026-12-16T16:00:39+00:00",
          "kind": "reload",
          "text": "coupon \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:40+00:00",
          "kind": "check",
          "text": "East store \u00b7 discount applied at 23:59:59"
        },
        {
          "at": "2026-12-16T16:00:40+00:00",
          "kind": "reload",
          "text": "coupon \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:40+00:00",
          "kind": "restored",
          "text": "East store \u00b7 discount applied at 23:59:59 \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "alerts": [
    {
      "case": "alerts",
      "checkedAt": "2026-12-16T16:00:42+00:00",
      "checks": [
        {
          "name": "Sustained errors",
          "ok": false,
          "detail": "No page during sustained errors"
        },
        {
          "name": "Noise control",
          "ok": false,
          "detail": "Short spikes and isolated errors must stay quiet"
        },
        {
          "name": "Recovery",
          "ok": false,
          "detail": "Clear the page on recovery and count a new incident from scratch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:42+00:00",
          "kind": "start",
          "text": "Missed page at checkout"
        },
        {
          "at": "2026-12-16T16:00:42+00:00",
          "kind": "check",
          "text": "No page during sustained errors"
        }
      ]
    },
    {
      "case": "alerts",
      "checkedAt": "2026-12-16T16:00:43+00:00",
      "checks": [
        {
          "name": "Sustained errors",
          "ok": true,
          "detail": "Page active during sustained errors"
        },
        {
          "name": "Noise control",
          "ok": true,
          "detail": "Short spikes and isolated errors must stay quiet"
        },
        {
          "name": "Recovery",
          "ok": true,
          "detail": "Clear the page on recovery and count a new incident from scratch"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh alerts process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:42+00:00",
          "kind": "start",
          "text": "Missed page at checkout"
        },
        {
          "at": "2026-12-16T16:00:42+00:00",
          "kind": "check",
          "text": "No page during sustained errors"
        },
        {
          "at": "2026-12-16T16:00:43+00:00",
          "kind": "reload",
          "text": "alerts \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:43+00:00",
          "kind": "check",
          "text": "Page active during sustained errors"
        },
        {
          "at": "2026-12-16T16:00:43+00:00",
          "kind": "reload",
          "text": "alerts \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:43+00:00",
          "kind": "restored",
          "text": "Page active during sustained errors \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "latency": [
    {
      "case": "latency",
      "checkedAt": "2026-12-16T16:01:00+00:00",
      "checks": [
        {
          "name": "Request count",
          "ok": false,
          "detail": "Report misses successful orders"
        },
        {
          "name": "Tail latency",
          "ok": false,
          "detail": "Reported p95 does not match"
        },
        {
          "name": "Source log",
          "ok": true,
          "detail": "The shift's original access.tsv and seed must stay intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:01:00+00:00",
          "kind": "start",
          "text": "The latency report is empty"
        },
        {
          "at": "2026-12-16T16:01:00+00:00",
          "kind": "check",
          "text": "Report misses successful orders"
        }
      ]
    },
    {
      "case": "latency",
      "checkedAt": "2026-12-16T16:01:02+00:00",
      "checks": [
        {
          "name": "Request count",
          "ok": true,
          "detail": "Successful orders counted"
        },
        {
          "name": "Tail latency",
          "ok": true,
          "detail": "Reported p95 matches end-to-end times"
        },
        {
          "name": "Source log",
          "ok": true,
          "detail": "The shift's original access.tsv and seed must stay intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh latency process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:01:00+00:00",
          "kind": "start",
          "text": "The latency report is empty"
        },
        {
          "at": "2026-12-16T16:01:00+00:00",
          "kind": "check",
          "text": "Report misses successful orders"
        },
        {
          "at": "2026-12-16T16:01:01+00:00",
          "kind": "reload",
          "text": "latency \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:01:01+00:00",
          "kind": "check",
          "text": "Successful orders counted"
        },
        {
          "at": "2026-12-16T16:01:01+00:00",
          "kind": "reload",
          "text": "latency \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:01:02+00:00",
          "kind": "restored",
          "text": "Successful orders counted \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "retries": [
    {
      "case": "retries",
      "checkedAt": "2026-12-16T16:00:50+00:00",
      "checks": [
        {
          "name": "Upstream load",
          "ok": false,
          "detail": "9 upstream attempts for one request"
        },
        {
          "name": "Transient recovery",
          "ok": true,
          "detail": "HTTP 503 \u2192 200"
        },
        {
          "name": "Permanent error",
          "ok": false,
          "detail": "HTTP 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422 \u2192 422"
        },
        {
          "name": "Unsafe write",
          "ok": false,
          "detail": "HTTP 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504 \u2192 504"
        },
        {
          "name": "Healthy request",
          "ok": true,
          "detail": "HTTP 200"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:49+00:00",
          "kind": "start",
          "text": "Nine calls for one quote"
        },
        {
          "at": "2026-12-16T16:00:50+00:00",
          "kind": "check",
          "text": "9 upstream attempts for one request"
        }
      ]
    },
    {
      "case": "retries",
      "checkedAt": "2026-12-16T16:00:51+00:00",
      "checks": [
        {
          "name": "Upstream load",
          "ok": true,
          "detail": "2 upstream attempts for one request"
        },
        {
          "name": "Transient recovery",
          "ok": true,
          "detail": "HTTP 503 \u2192 200"
        },
        {
          "name": "Permanent error",
          "ok": true,
          "detail": "HTTP 422"
        },
        {
          "name": "Unsafe write",
          "ok": true,
          "detail": "HTTP 504"
        },
        {
          "name": "Healthy request",
          "ok": true,
          "detail": "HTTP 200"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh retries process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:49+00:00",
          "kind": "start",
          "text": "Nine calls for one quote"
        },
        {
          "at": "2026-12-16T16:00:50+00:00",
          "kind": "check",
          "text": "9 upstream attempts for one request"
        },
        {
          "at": "2026-12-16T16:00:50+00:00",
          "kind": "reload",
          "text": "retries \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:50+00:00",
          "kind": "check",
          "text": "1 upstream attempt for one request"
        },
        {
          "at": "2026-12-16T16:00:50+00:00",
          "kind": "reload",
          "text": "retries \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:51+00:00",
          "kind": "restored",
          "text": "2 upstream attempts for one request \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "probes": [
    {
      "case": "probes",
      "checkedAt": "2026-12-16T16:00:46+00:00",
      "checks": [
        {
          "name": "Dependency outage",
          "ok": false,
          "detail": "Restart requested during a dependency outage"
        },
        {
          "name": "Hang recovery",
          "ok": true,
          "detail": "Hung worker must trigger a restart"
        },
        {
          "name": "Traffic routing",
          "ok": false,
          "detail": "Traffic admitted during: start, dependency, healthy"
        },
        {
          "name": "Warmup",
          "ok": false,
          "detail": "Starting and healthy workers must stay up"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:45+00:00",
          "kind": "start",
          "text": "A dependency outage restarts the API"
        },
        {
          "at": "2026-12-16T16:00:46+00:00",
          "kind": "check",
          "text": "Restart requested during a dependency outage"
        }
      ]
    },
    {
      "case": "probes",
      "checkedAt": "2026-12-16T16:00:47+00:00",
      "checks": [
        {
          "name": "Dependency outage",
          "ok": true,
          "detail": "No restart during a dependency outage"
        },
        {
          "name": "Hang recovery",
          "ok": true,
          "detail": "Hung worker must trigger a restart"
        },
        {
          "name": "Traffic routing",
          "ok": true,
          "detail": "Traffic admitted during: healthy"
        },
        {
          "name": "Warmup",
          "ok": true,
          "detail": "Starting and healthy workers must stay up"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh probes process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:45+00:00",
          "kind": "start",
          "text": "A dependency outage restarts the API"
        },
        {
          "at": "2026-12-16T16:00:46+00:00",
          "kind": "check",
          "text": "Restart requested during a dependency outage"
        },
        {
          "at": "2026-12-16T16:00:46+00:00",
          "kind": "reload",
          "text": "probes \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:46+00:00",
          "kind": "check",
          "text": "No restart during a dependency outage"
        },
        {
          "at": "2026-12-16T16:00:47+00:00",
          "kind": "reload",
          "text": "probes \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:47+00:00",
          "kind": "restored",
          "text": "No restart during a dependency outage \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "deploy": [
    {
      "case": "deploy",
      "checkedAt": "2026-12-16T16:00:53+00:00",
      "checks": [
        {
          "name": "Late deployment",
          "ok": false,
          "detail": "New release lost after two jobs"
        },
        {
          "name": "Explicit rollback",
          "ok": false,
          "detail": "A new job can restore a previous version and keep it active"
        },
        {
          "name": "Independent environments",
          "ok": true,
          "detail": "Production and staging each accept their own release"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:53+00:00",
          "kind": "start",
          "text": "Yesterday\u2019s release is back"
        },
        {
          "at": "2026-12-16T16:00:53+00:00",
          "kind": "check",
          "text": "New release lost after two jobs"
        }
      ]
    },
    {
      "case": "deploy",
      "checkedAt": "2026-12-16T16:00:54+00:00",
      "checks": [
        {
          "name": "Late deployment",
          "ok": true,
          "detail": "Production kept the new release"
        },
        {
          "name": "Explicit rollback",
          "ok": true,
          "detail": "A new job can restore a previous version and keep it active"
        },
        {
          "name": "Independent environments",
          "ok": true,
          "detail": "Production and staging each accept their own release"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh deploy process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:53+00:00",
          "kind": "start",
          "text": "Yesterday\u2019s release is back"
        },
        {
          "at": "2026-12-16T16:00:53+00:00",
          "kind": "check",
          "text": "New release lost after two jobs"
        },
        {
          "at": "2026-12-16T16:00:53+00:00",
          "kind": "reload",
          "text": "deploy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:54+00:00",
          "kind": "check",
          "text": "Production kept the new release"
        },
        {
          "at": "2026-12-16T16:00:54+00:00",
          "kind": "reload",
          "text": "deploy \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:54+00:00",
          "kind": "restored",
          "text": "Production kept the new release \u00b7 Cold start passed"
        }
      ]
    }
  ],
  "ledger": [
    {
      "case": "ledger",
      "checkedAt": "2026-12-16T16:00:57+00:00",
      "checks": [
        {
          "name": "Ledger read",
          "ok": false,
          "detail": "POST /ledger \u00b7 HTTP 503"
        },
        {
          "name": "Confirmed entries",
          "ok": false,
          "detail": "Compare every sequence number and amount with confirmed.csv"
        },
        {
          "name": "Original files",
          "ok": true,
          "detail": "Keep the original database, snapshots and confirmation list intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        }
      ],
      "passed": false,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:57+00:00",
          "kind": "start",
          "text": "Payments won\u2019t reconcile"
        },
        {
          "at": "2026-12-16T16:00:57+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 503"
        }
      ]
    },
    {
      "case": "ledger",
      "checkedAt": "2026-12-16T16:00:58+00:00",
      "checks": [
        {
          "name": "Ledger read",
          "ok": true,
          "detail": "POST /ledger \u00b7 HTTP 200"
        },
        {
          "name": "Confirmed entries",
          "ok": true,
          "detail": "Compare every sequence number and amount with confirmed.csv"
        },
        {
          "name": "Original files",
          "ok": true,
          "detail": "Keep the original database, snapshots and confirmation list intact"
        },
        {
          "name": "Service continuity",
          "ok": true,
          "detail": "Original process must serve requests on :8080"
        },
        {
          "name": "Saved settings",
          "ok": true,
          "detail": "Valid settings for :8080 required"
        },
        {
          "name": "Cold start",
          "ok": true,
          "detail": "Fresh ledger process passed the same checks with new requests"
        }
      ],
      "passed": true,
      "format": "breakfix/v1",
      "timeline": [
        {
          "at": "2026-12-16T16:00:57+00:00",
          "kind": "start",
          "text": "Payments won\u2019t reconcile"
        },
        {
          "at": "2026-12-16T16:00:57+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 503"
        },
        {
          "at": "2026-12-16T16:00:57+00:00",
          "kind": "reload",
          "text": "ledger \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:58+00:00",
          "kind": "check",
          "text": "POST /ledger \u00b7 HTTP 200"
        },
        {
          "at": "2026-12-16T16:00:58+00:00",
          "kind": "reload",
          "text": "ledger \u00b7 accepted"
        },
        {
          "at": "2026-12-16T16:00:58+00:00",
          "kind": "restored",
          "text": "POST /ledger \u00b7 HTTP 200 \u00b7 Cold start passed"
        }
      ]
    }
  ]
};
const REPLAYS = [
  {
    "request": {
      "command": "http 8080/orders",
      "output": "HTTP 502 Bad Gateway\n{\"error\": \"Bad Gateway\"}"
    },
    "health": {
      "command": "http 8080/health",
      "output": "HTTP 200 OK\n{\"service\": \"proxy\"}"
    },
    "listeners": {
      "command": "sockets",
      "output": "  PID  LISTEN\n    7  127.0.0.1:9120\n    8  127.0.0.1:8080"
    },
    "log": {
      "command": "tail -n 2 proxy.log",
      "output": "15:59:49 GET /orders upstream=127.0.0.1:9210 ConnectionRefusedError [Errno 111] Connection refused\n15:59:49 \"GET /orders HTTP/1.1\" 502 -"
    },
    "direct": {
      "command": "http 9120/orders",
      "output": "HTTP 200 OK\n{\"service\": \"orders\", \"count\": 0}"
    },
    "config": {
      "command": "head -n 3 proxy.conf orders.conf",
      "output": "==> proxy.conf <==\nlisten=8080\nupstream=9210\nhost=orders.local\n\n==> orders.conf <==\nlisten=9120\nhost=orders.local"
    },
    "restored": {
      "command": "http POST 8080/orders '{\"id\": \"demo-1\", \"units\": 2}'\nhttp 8080/orders/demo-1",
      "output": "HTTP 201 Created\n{\"id\": \"demo-1\", \"units\": 2}\nHTTP 200 OK\n{\"id\": \"demo-1\", \"units\": 2}"
    },
    "proof": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
  },
  {
    "request": {
      "command": "http 8080/orders",
      "output": "HTTP 502 Bad Gateway\n{\"error\": \"Bad Gateway\"}"
    },
    "health": {
      "command": "http 8080/health",
      "output": "HTTP 200 OK\n{\"service\": \"proxy\"}"
    },
    "listeners": {
      "command": "sockets",
      "output": "  PID  LISTEN\n    8  127.0.0.1:8080\n    7  127.0.0.1:9120"
    },
    "log": {
      "command": "tail -n 2 proxy.log",
      "output": "15:59:57 GET /orders upstream=127.0.0.1:9120 RemoteDisconnected Remote end closed connection without response\n15:59:57 \"GET /orders HTTP/1.1\" 502 -"
    },
    "direct": {
      "command": "http 9120/orders",
      "output": "HTTP 200 OK\n{\"service\": \"orders\", \"count\": 0}"
    },
    "config": {
      "command": "head -n 3 proxy.conf orders.conf",
      "output": "==> proxy.conf <==\nlisten=8080\nupstream=9120\nhost=archive.local\n\n==> orders.conf <==\nlisten=9120\nhost=orders.local"
    },
    "restored": {
      "command": "http POST 8080/orders '{\"id\": \"demo-1\", \"units\": 2}'\nhttp 8080/orders/demo-1",
      "output": "HTTP 201 Created\n{\"id\": \"demo-1\", \"units\": 2}\nHTTP 200 OK\n{\"id\": \"demo-1\", \"units\": 2}"
    },
    "proof": "GET /orders via :8080 \u00b7 200 \u00b7 5/5 orders verified \u00b7 Cold start passed"
  }
];
