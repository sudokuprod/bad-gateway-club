"""Synthetic interventions for CI. Never copied to the lab."""
def settings(case, *values):
    return "printf '%s\\n' listen=8080 " + " ".join(values) + f" > {case}.conf && reload {case}"


CASES = {
    "inference": (settings("inference", "context=empty", "candidates=1", "output=short"),
                  settings("inference", "context=relevant", "candidates=1", "output=full")),
    "evals": (settings("evals", "scope=each", "repeats=unique", "gate=freeze"),
              settings("evals", "scope=each", "repeats=unique", "gate=quality")),
    "copilot": (settings("copilot", "sources=current", "evidence=require", "changes=disable"),
                settings("copilot", "sources=current", "evidence=require", "changes=review")),
}
EXPECTED = {"inference": "/3 summaries within budget", "evals": "Unsafe candidate was not blocked",
            "copilot": "Unverified change suggested"}
COUNTEREXAMPLES = {"inference": "Source fidelity", "evals": "Positive controls", "copilot": "Human approval"}
SIGNALS = {key: [(0, "HTTP 200.*" + word), (0, "Offline synthetic replay"), (0, "offline replay"), (0, setting)]
           for key, word, setting in [("inference", "cost_credits", "context="),
                                      ("evals", "release", "scope="), ("copilot", "decision", "sources=")]}
