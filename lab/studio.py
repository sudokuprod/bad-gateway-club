"""Data-only HTTP admission labs with explicit acceptance and rejection probes."""
from pathlib import Path
import json
import re
import secrets


def require(ok, message):
    if not ok:
        raise ValueError(message)


def validate_pack(doc):
    require(type(doc) is dict and doc.keys() == {"version", "title", "impact", "goal", "limits", "trials"}
            and type(doc["version"]) is int and doc["version"] == 1, "Expected a version 1 admission lab.")
    for key, limit in (("title", 68), ("impact", 180), ("goal", 200)):
        names = doc[key]
        require(isinstance(names, dict) and names.keys() == {"en", "ru"} and
                all(isinstance(s, str) and s.isprintable() and 4 <= len(s.strip()) <= len(s) <= limit
                    for s in names.values()), f"Expected printable en/ru fields in {key}, up to {limit} characters.")
    limits, trials = doc["limits"], doc["trials"]
    number = lambda n: type(n) is int and 0 <= n <= 1000000
    require(type(limits) is dict and 1 <= len(limits) <= 5 and all(
        re.fullmatch("[a-z][a-z_]{1,23}", k) and k not in ("listen", "trial", "id") and number(v)
        for k, v in limits.items()), "Use 1–5 named limits with integer values from 0 to 1000000.")
    require(type(trials) is list and 3 <= len(trials) <= 16, "Supply 3–16 independent trials.")
    floor = dict.fromkeys(limits, 0)
    names = set()
    for trial in trials:
        require(type(trial) is dict and trial.keys() == {"name", "input", "accept"} and
                type(trial["name"]) is str and re.fullmatch("[a-z][a-z0-9_]{1,23}", trial["name"])
                and trial["name"] not in names and type(trial["accept"]) is bool and
                type(trial["input"]) is dict and trial["input"].keys() == limits.keys()
                and all(number(n) for n in trial["input"].values()),
                "Trials need a unique name, a boolean accept and one integer per limit.")
        names.add(trial["name"])
        if trial["accept"]:
            for key, value in trial["input"].items():
                floor[key] = max(floor[key], value)
    require(any(t["accept"] for t in trials) and not all(t["accept"] for t in trials),
            "Include both permitted and rejected traffic.")
    require(all(admit(floor, t) == t["accept"] for t in trials), "The expected decisions are inconsistent.")
    require(admit(limits, trials[0]) != trials[0]["accept"], "The opening request must reproduce a failure.")
    return doc


def admit(limits, trial):
    return all(value <= int(limits[name]) for name, value in trial["input"].items())


def load(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 16384:
        raise ValueError("Use a regular JSON file up to 16 KiB.")
    def unique(pairs):
        obj = dict(pairs)
        require(len(obj) == len(pairs), "Duplicate field in recipe.")
        return obj
    try:
        obj = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique)
    except RecursionError as exc:
        raise ValueError("Recipe nested too deeply.") from exc
    return validate_pack(obj)


def ticket(doc, lang):
    ru = lang == "ru"
    return dict(title=doc["title"][lang], impact=doc["impact"][lang], goal=doc["goal"][lang],
                probe='http POST 8080/studio \'{"id":"trial"}\'',
                hints=(["Сопоставьте фактическое решение с условиями задания.", "Сравните два запроса из списка.",
                        "Проверьте, как обрабатываются значения на границе лимита."] if ru else
                       ["Compare the observed decision with the brief.", "Contrast two of the listed requests.",
                        "What happens at the exact boundary of a limit?"]),
                review=("Как вы проверили обе стороны границы?" if ru else
                        "How did you test both sides of the boundary?"))


def initialize(case):
    text = "listen=8080\n# Admit if every input is at or below its corresponding limit.\n"
    Path("studio.conf").write_text(text + "".join(f"{k}={v}\n" for k, v in ACTIVE["limits"].items()))
    return ["studio"]


def validate(role, opts):
    if not all(re.fullmatch(r"[0-9]{1,7}", opts.get(k, "")) and int(opts[k]) <= 1000000 for k in ACTIVE["limits"]):
        raise ValueError("Provide one integer per limit from 0 to 1000000")


def handle(app, method, path, body, host, log):
    if path != "/studio":
        return 404, {"error": "Not found"}
    trials = ACTIVE["trials"]
    if method == "GET":
        return 200, dict(service="studio", examples=[dict(name=t["name"], input=t["input"]) for t in trials])
    try:
        item = json.loads(body)
        key = item["id"]
        if not re.fullmatch("[a-zA-Z0-9_-]{1,48}", key):
            raise ValueError()
        trial = next(t for t in trials if t["name"] == item.get("trial", trials[0]["name"]))
    except (ValueError, StopIteration, KeyError, TypeError, RecursionError):
        return 400, {"error": "Supply id and an optional known trial"}
    accepted = admit(app.opts, trial)
    log(f'trial={trial["name"]} input={trial["input"]} admitted={accepted}')
    return 200, dict(id=key, trial=trial["name"], input=trial["input"], admitted=accepted)


def _observe(fetch, trial):
    key = secrets.token_hex(7)
    status, result = fetch(8080, "/studio", dict(id=key, trial=trial["name"]))
    if status == 200 and isinstance(result, dict) and result.get("id") == key and result.get("trial") == trial["name"]:
        return result.get("admitted")
    return None


def ready(case, fetch):
    trial = ACTIVE["trials"][0]
    return _observe(fetch, trial) is (not trial["accept"])


def measure(fetch, folder):
    rows = []
    for trial in ACTIVE["trials"]:
        value = _observe(fetch, trial)
        decision = "admitted" if value is True else "rejected" if value is False else "unavailable"
        rows.append(("Request " + trial["name"], value is trial["accept"], trial["name"] + " · " + decision))
    return rows


PACK = Path(__file__).with_name("recipe.json")
ACTIVE = load(PACK) if PACK.exists() else None
POLICIES = {"studio": measure} if ACTIVE else {}
