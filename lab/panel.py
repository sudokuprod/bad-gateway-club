"""Pinned incident brief and timeline around a native Bash scrolling region."""
import os
import textwrap
import unicodedata

from catalog import CASES

RESET = "\033[0m"
LEAVE = "\033[r\033[0m\033[?1049l"
INK = (19, 33, 32)
PAPER = (246, 245, 234)
SLATE = (29, 46, 44)
DIM = (177, 201, 193)
MINT = (139, 232, 198)
ORANGE = (255, 155, 115)
CYAN = (127, 218, 227)
STATUS = {"open": ("OPEN", ORANGE), "checking": ("CHECKING", CYAN),
          "restored": ("RESTORED", MINT), "error": ("CHECK ERROR", ORANGE)}


def fit(text, width):
    """Keep unknown event text out of cursor controls and adjacent columns."""
    chars = []
    cells = 0
    for i, ch in enumerate(text):
        if not ch.isprintable():
            ch = " "
        size = 0 if unicodedata.combining(ch) else 2 if unicodedata.east_asian_width(ch) in "WF" else 1
        if cells + size > width or (cells + size == width and i < len(text) - 1):
            return "".join(chars) + "…" + " " * (width - cells - 1)
        cells += size
        chars.append(ch)
    return "".join(chars) + " " * (width - cells)


def paint(text, fg=PAPER, bg=INK, bold=False):
    r, g, b = fg
    x, y, z = bg
    weight = "1;" if bold else ""
    return f"\033[{weight}38;2;{r};{g};{b};48;2;{x};{y};{z}m{text}{RESET}"


def event_line(event, width):
    kind = event["kind"]
    color = {"restored": MINT, "check": ORANGE, "error": ORANGE}.get(kind, CYAN)
    stamp = event["at"][11:19]
    return (paint(" " + stamp + "  ", DIM) + paint(fit(kind.upper(), 10), color, bold=True)
            + paint(fit(event["text"], width - 21)))


def wrap(text, width):
    """Avoid a nearly empty last line without growing the pinned area."""
    lines = textwrap.wrap(text, width)
    if len(lines) > 1 and len(lines[-1]) < width // 3:
        for size in range(width - 1, width // 2, -1):
            candidate = textwrap.wrap(text, size)
            if len(candidate) > len(lines):
                break
            lines = candidate
    return lines


def layout(state, session, width, height):
    """Return rows above and below the shell, exactly width cells per row."""
    ticket = CASES[state["case"]]
    status = state["status"]
    badge, tint = STATUS[status]
    stamp = f"  {badge}  "
    name = "  " + state["case"] + "  /  " + session
    brand = "  BREAKFIX  "
    top = [paint(brand, INK, CYAN, True)
           + paint(fit(name, width - len(brand) - len(stamp)), DIM, SLATE)
           + paint(stamp, INK, tint, True)]
    wide = width >= 106 and height >= 24
    left = min(74, width // 2 + 3) if wide else width
    right = width - left
    title = ticket["title"] if status != "restored" else state["case"].capitalize() + " restored"
    impact = ticket["impact"] if status != "restored" else "Checks passed. Type review for the debrief."
    brief = [paint(fit("  " + title, left), tint, bold=True)]
    brief.extend(paint(fit("  " + row, left)) for row in wrap(impact, left - 4))
    # Keep the scroll region stable when recovery changes the headline.
    while len(brief) < 1 + len(textwrap.wrap(ticket["impact"], left - 4)):
        brief.append(paint(" " * left))
    if height >= 27:
        brief.extend(paint(fit("  " + row, left), DIM)
                     for row in wrap(ticket["goal"], left - 4))
    brief.append(paint(fit("  $ " + ticket["probe"], left), CYAN, bold=True))
    events = state["timeline"]
    if wide:
        count = max(5, len(brief))
        feed = [paint(fit(" SHIFT TIMELINE   /   UTC", right - 1), DIM, bold=True)]
        feed.extend(event_line(e, right - 1) for e in events[-(count - 1):][::-1])
        for i in range(count):
            l = brief[i] if i < len(brief) else paint(" " * left)
            r = feed[i] if i < len(feed) else paint(" " * (right - 1))
            top.append(l + paint("│", DIM) + r)
    else:
        top.extend(brief)
    top.append(paint(fit("  BASH    /work    Auto-check on changes  ·  sends probes", width),
                     DIM, SLATE))
    bottom = []
    if not wide:
        count = 3 if height >= 25 else 1
        bottom.append(paint(fit("  SHIFT TIMELINE   /   UTC", width), CYAN, SLATE, True))
        bottom.extend([paint(" " * width)] * (count - min(count, len(events))))
        bottom.extend(event_line(e, width) for e in events[-count:])
    bottom.append(paint(fit("  guide    hint    check    timeline    note    review    exit", width),
                        PAPER, SLATE, True))
    return top, bottom


class Panel:
    def __init__(self, session):
        self.session = session
        self.size = None
        self.rows = {}

    def close(self):
        if self.size:
            print(LEAVE, end="", flush=True)
        self.size = None
        self.rows.clear()

    def draw(self, state, clear=False):
        width, height = os.get_terminal_size()
        if (width < 64 or height < 20 or os.environ.get("TERM") in (None, "dumb")
                or "NO_COLOR" in os.environ):
            self.close()
            return False
        width = min(width, 240)
        top, bottom = layout(state, self.session, width, height)
        first, last = len(top) + 1, height - len(bottom)
        size = (width, height, first, last)
        reset = clear or self.size != size
        out = []
        if not self.size:
            out.append("\033[?1049h")
        if reset:
            out.append(f"\033[2J\033[{first};{last}r")
            self.rows.clear()
        else:
            out.append("\0337")
        for start, rows in ((1, top), (last + 1, bottom)):
            for n, row in enumerate(rows, start):
                if self.rows.get(n) != row:
                    out.append(f"\033[{n};1H{row}")
                    self.rows[n] = row
        out.append(f"\033[{first};1H" if reset else "\0338")
        self.size = size
        if len(out) > 2:
            print("".join(out), end="", flush=True)
        return True
