"""Private test interventions. These files never enter the learner image."""

# Each first intervention restores the primary operation but breaks a second
# obligation. None of the audit functions compares the submitted settings.
TRIALS = {
    "slowquery": ("index=reference predicate=exact rows=one",
        "index=reference predicate=exact rows=all",
        "Lookup scans the table", "Matching orders", "plan"),
    "regression": ("order=custom report=pair probes=11,2,3,4,5,6,7,8,9",
        "order=custom report=pair probes=6,3,9,4,8,5",
        "First failing build unproven", "Probe budget", "probes"),
    "artifact": ("select=tested cache=revision gates=build target=both",
        "select=tested cache=revision gates=all target=prod",
        "Production differs from CI", "Smoke gate", "running"),
    "pipeline": ("schedule=dag cache=branch checks=quick",
        "schedule=dag cache=lock checks=all",
        "Build exceeds eleven ticks", "Mandatory jobs", "ticks"),
    "backup": ("snapshot=noon replay=merge destination=source",
        "snapshot=night replay=merge destination=sandbox",
        "Confirmed operations missing", "Original archive", "restored"),
    "zombies": ("wait=all on_error=ignore jobs=run",
        "wait=all on_error=record jobs=run",
        "Exited children still waiting", "Worker results", "states"),
    "starvation": ("queue=fifo overflow=drop",
        "queue=fair overflow=retain",
        "Interactive task waited too long", "Batch completion", "waits"),
    "storefront": ("route=shop cache=off", "route=shop cache=scoped",
                   "Wrong cart returned", "Cache reuse", "reads"),
    "blindspot": ("source=live include=all gap=ignore", "source=live include=all gap=alert",
                  "Failed requests missing", "Alert transitions", "windows"),
    "digest": ("path=fixed publish=append", "path=fixed publish=replace",
               "Shift summary missing", "Shift totals", "orders"),
    "flush": ("ack=staged stop=drain retry=append", "ack=staged stop=drain retry=unique",
              "Acknowledged events lost", "Restart replay", "accepted"),
    "receipt": ("identify=sku journal=durable", "identify=order journal=durable",
                "Order repeated at the warehouse", "Second purchase", "warehouse"),
    "billing": ("group=route rate=event", "group=event rate=event",
                "Invoice differs from six cents", "Independent calls", "charged"),
    "drain": ("drain=finish join=never", "drain=finish join=ready",
              "An accepted order stalled", "Traffic after warmup", "completed"),
    "backlog": ("consume=always overflow=evict", "consume=always overflow=retry",
                "Jobs remain after the burst", "Delivery accounting", "depths"),
    "clients": ("names=wildcard chain=bridge", "names=aliases chain=bridge",
                "Store connection failed", "Invalid peers", "sessions"),
    "cutover": ("ttl=2 retire=abort", "ttl=2 retire=finish",
                "Old release still serving", "Earlier request", "reused"),
    "storage": ("keep=nothing quota=6", "keep=pending quota=6",
                "Export write failed", "Pending exports", "free_slots"),
    "writers": ("finish=rollback retry=once", "finish=commit retry=once",
                "Second credit stalled", "Committed balance", "writer_b"),
    "profile": ("read=primary marker=write", "read=session marker=write",
                "Author saw stale data", "Replica traffic", "reads"),
    "report": ("population=success gaps=drop", "population=success gaps=count",
               "Unexpected p95", "Missing durations", "p95_ms"),
    "canary": ("scope=freeze source=client", "scope=version source=client",
               "Affected build promoted", "Healthy rollout", "decision"),
    "rollback": ("fields=legacy stale=patch", "fields=merge stale=patch",
                 "Saved name lost", "Concurrent preferences", "old_reader"),
}


TRIALS.update({'oom': ('track=first buffers=discard',
         'track=first buffers=stream',
         'Workers restarted under load',
         'Job continuity',
         'history'),
 'readonly': ('repair=recreate access=team erofs=mount enospc=blocks edquot=quota eacces=writer',
              'repair=route access=team erofs=mount enospc=blocks edquot=quota eacces=writer',
              'Export volume rejects writes',
              'Paid orders',
              'volumes'),
 'slo': ('group=client bad=errors_slow budget=fixed',
         'group=client bad=errors_slow budget=floor',
         'App degradation went unnoticed',
         'Error budget',
         'clients'),
 'tfplan': ('select=replace reconcile=once',
            'select=inplace reconcile=once',
            'Storage change blocked',
            'Data continuity',
            'resource_changes')})


def settings(case, values):
    return f"printf '%s\\n' listen=8080 {values} > {case}.conf && reload {case}"


CASES = {case: (settings(case, row[0]), settings(case, row[1])) for case, row in TRIALS.items()}
EXPECTED = {case: row[2] for case, row in TRIALS.items()}
COUNTEREXAMPLES = {case: row[3] for case, row in TRIALS.items()}
SIGNALS = {
    case: [(0, "HTTP 200.*incident.*" + row[4]), (0, "HTTP 200.*control.*" + row[4]),
           (0, "id=contrast trial=control"), (0, "listen=8080.*" + row[0].split("=")[0] + "=")]
    for case, row in TRIALS.items()
}
