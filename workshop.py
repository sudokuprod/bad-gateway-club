"""Build a standalone lab from a validated, bilingual JSON policy. No plugin code."""
import argparse
import json
from pathlib import Path
import shutil

from engine import EngineError, FILES
from lab import studio
from preview import ASSETS
from observer import DESK_ASSETS, LIBRARY_ASSETS

ROOT = Path(__file__).resolve().parent
TEMPLATE = {
    "version": 1,
    "title": {"en": "Small batches are rejected", "ru": "Сервис отклоняет небольшие пакеты"},
    "impact": {"en": "Scheduled imports are refused even when the file meets the published limits.",
               "ru": "Сервис отклоняет импорт, хотя файл соответствует опубликованным ограничениям."},
    "goal": {"en": "Accept up to 40 rows and 256 KiB inclusive. Refuse requests above either limit.",
             "ru": "Принимайте до 40 строк и 256 КиБ включительно. Отклоняйте превышение любого из лимитов."},
    "limits": {"rows": 30, "kib": 512},
    "trials": [dict(name=name, input=dict(rows=n, kib=size), accept=ok) for name, n, size, ok in (
        ("standard", 40, 256, True), ("tiny", 1, 1, True), ("large", 5, 257, False), ("long", 41, 128, False))]
}


def data(doc):
    en, ru = (studio.ticket(doc, lang) for lang in ("en", "ru"))
    steps = []
    for i, (cmd, title, caption) in enumerate((
        (en["probe"], "Reproduce the request", "Повторите запрос"),
        ("http 8080/studio", "Inspect examples", "Сравните примеры"),
        ("logs", "Check admission decisions", "Изучите принятые решения"),
        ("cat studio.conf", "Inspect current limits", "Изучите лимиты"))):
        def lesson(t, label):
            return [label, t["goal"] if i == 0 else t["hints"][i - 1], t["hints"][min(i, 2)]]
        steps.append(dict(command=cmd, en=lesson(en, title), ru=lesson(ru, caption)))
    parts = {"INCIDENTS": en, "MATERIALS.RU": ru, "MATERIALS.LESSONS": steps,
             "MATERIALS.OPENER": [2, en["hints"][0], ru["hints"][0]]}
    return "".join(f"\n{k}.studio = {json.dumps(value)};" for k, value in parts.items()) + "\n"


def build(doc, dest):
    """Use only the shipped runtime and licenses. Sessions, reports and tests stay outside."""
    studio.validate_pack(doc)
    if studio.ACTIVE:
        raise ValueError("Create a new pack from the original club folder.")
    names = ["bgc", "breakfix", "LICENSE", "docs/PROVENANCE.md", "engine.py", "observer.py", "progress.py",
             "preview.py", "wsframes.py", "deskbridge.py", "chooser.py", "container_manager.py", "workshop.py", "evaluation.py",
             "web/vendor/LICENSE-addon-fit", "web/vendor/LICENSE-xterm", "web/fonts/LICENSE-onest.txt",
             "web/fonts/LICENSE-sofia-sans-extra-condensed.txt"]
    names.extend("lab/" + name for name in FILES)
    names.extend("web/" + name for name in ASSETS | DESK_ASSETS | LIBRARY_ASSETS)
    for name in names:
        path = ROOT / name
        if not path.is_file() or path.resolve() != path:
            raise ValueError(f"Expected regular runtime file {name}")
    dest.mkdir(mode=0o700)
    for name in names:
        target = dest / name
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copy(ROOT / name, target)
    recipe = json.dumps(doc, ensure_ascii=False, separators=(",", ":"))
    (dest / "lab/recipe.json").write_text(recipe, encoding="utf-8")
    docker = dest / "lab/Dockerfile"
    docker.write_text(docker.read_text().replace("COPY service.py ", "COPY recipe.json service.py ", 1))
    with (dest / "web/data.js").open("a") as out:
        out.write(data(doc))
    (dest / "README.md").write_text("# Bad Gateway Club\n\nRun `./bgc start studio --web`. "
        "Leave the host terminal open. To resume, run `./bgc shell studio --web`. "
        "To discard this lab, run `./bgc stop studio`. Use only synthetic data.\n")


def main(args):
    p = argparse.ArgumentParser(prog="./bgc lab", description="Create a bilingual HTTP admission lab.")
    sub = p.add_subparsers(dest="action", required=True)
    for action in ("init", "validate", "build"):
        cmd = sub.add_parser(action)
        cmd.add_argument("file", type=Path)
        if action == "build":
            cmd.add_argument("destination", type=Path)
    opt = p.parse_args(args)
    try:
        if opt.action == "init":
            with opt.file.open("x", encoding="utf-8") as out:
                out.write(json.dumps(TEMPLATE, ensure_ascii=False, indent=2) + "\n")
            print("Created a sample. Edit the ticket, policy and control requests, then run ./bgc lab validate FILE.")
        else:
            doc = studio.load(opt.file)
            print(f'Valid admission lab · {len(doc["trials"])} trials')
            if opt.action == "build":
                build(doc, opt.destination)
                print("In the new directory, run ./bgc start studio --web")
        return 0
    except ValueError as exc:
        raise EngineError(f"Invalid lab: {exc}") from exc
