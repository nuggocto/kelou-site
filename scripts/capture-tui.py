"""Capture the Kelou TUI and Waybar output for the landing page.

Runs `kelou` in a pseudo-terminal with a throwaway database, adds a few tasks
and a note, starts a focus interval, and writes the screen cells and the
Waybar JSON to src/data/capture.json.

Usage: python scripts/capture-tui.py [path-to-kelou]
Needs: pip install pyte
"""
import fcntl, json, os, pty, select, shutil, struct, sys, tempfile, termios, time
import subprocess
import pyte

COLS, ROWS = 80, 24
binary = sys.argv[1] if len(sys.argv) > 1 else shutil.which("kelou")
out_path = os.path.join(os.path.dirname(__file__), "..", "src", "data", "capture.json")


class Screen(pyte.Screen):
    # pyte drops SGR 2 (dim). Kelou never blinks, so store dim in `blink`.
    def select_graphic_rendition(self, *attrs, private=False):
        mapped = []
        for a in attrs:
            if a == 2:
                mapped.append(5)
            elif a == 22:
                mapped += [22, 25]
            else:
                mapped.append(a)
        super().select_graphic_rendition(*mapped)


home = tempfile.mkdtemp(prefix="kelou-capture-")
note_script = os.path.join(home, "write-note")
with open(note_script, "w") as f:
    f.write('#!/bin/sh\nprintf "Start from the import example in the README.\\n" > "$1"\n')
os.chmod(note_script, 0o755)
env = {"PATH": "/usr/bin:/bin", "HOME": home, "TERM": "xterm-256color", "VISUAL": note_script,
       "XDG_DATA_HOME": home + "/data", "XDG_CONFIG_HOME": home + "/config", "XDG_RUNTIME_DIR": home + "/run"}
for k in ("XDG_DATA_HOME", "XDG_CONFIG_HOME", "XDG_RUNTIME_DIR"):
    os.makedirs(env[k], mode=0o700, exist_ok=True)
os.makedirs(env["XDG_CONFIG_HOME"] + "/kelou")
with open(env["XDG_CONFIG_HOME"] + "/kelou/quotes.txt", "w") as f:
    f.write("One thing at a time.\n")

screen = Screen(COLS, ROWS)
stream = pyte.ByteStream(screen)
pid, fd = pty.fork()
if pid == 0:
    fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
    os.execve(binary, [binary], env)
fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))


def pump(sec):
    end = time.time() + sec
    while time.time() < end:
        r, _, _ = select.select([fd], [], [], 0.02)
        if r:
            try:
                stream.feed(os.read(fd, 65536))
            except OSError:
                return


def keys(s, wait=0.4):
    os.write(fd, s.encode())
    pump(wait)


def snapshot():
    rows = []
    for y in range(ROWS):
        row = []
        for x in range(COLS):
            c = screen.buffer[y][x]
            row.append([c.data, c.fg, int(c.bold), int(c.blink)])
        rows.append(row)
    return rows


def lean_with_drop(rows):
    """True for the frame where the heron leans over the bowl and a drop falls.

    At 80x24 the stage fills screen rows 11 to 18 and its water line is row 16.
    The falling drop is a cyan cell on row 15. In the dip frames the bill
    reaches the water, which leaves a bright (not dim) yellow cell on row 16
    inside the bowl. The legs are bright yellow too, but sit left of the bowl.
    """
    def cells(y, x0, test):
        return [x for x in range(x0, COLS) if rows[y][x][0].strip() and test(rows[y][x])]
    bowl = [x for x in range(40, COLS) if rows[17][x][0] == "▀"]
    if not bowl:
        return False
    drop = cells(15, 40, lambda c: c[1] == "cyan")
    bill_in_water = cells(16, bowl[0], lambda c: c[1] in ("yellow", "brown") and not c[3])
    return bool(drop) and not bill_in_water


def waybar_line():
    out = subprocess.run([binary, "status", "--waybar"], env=env, capture_output=True, text=True).stdout
    return json.loads(out)


pump(1.2)
for title in ["Write the import example", "Reply to the packaging issue", "Check Tab on an empty list"]:
    keys("a", 0.3); keys(title, 0.2); keys("\r", 0.5)
keys("n", 0.5); keys("a", 1.2); keys("\x1b", 0.5)
keys(" ", 1.0)
pump(5.5)  # let the clock tick a few seconds past 25:00

# The focus sequence repeats every 19 ticks; wait for the drop frame and read
# the Waybar line at the same moment so both show the same time.
best = waybar = None
for _ in range(120):
    pump(0.05)
    snap = snapshot()
    if lean_with_drop(snap):
        best, waybar = snap, waybar_line()
        break
if best is None:
    sys.exit("never saw the lean-with-drop frame; is motion on and the terminal focused?")
keys("s", 0.3); keys("q", 0.5)
try:
    os.waitpid(pid, 0)
except ChildProcessError:
    pass
shutil.rmtree(home, ignore_errors=True)

with open(out_path, "w") as f:
    json.dump({"cols": COLS, "rows": ROWS, "cells": best, "waybar": waybar}, f, ensure_ascii=False)
print("\n".join("".join(c[0] for c in row) for row in best))
print(json.dumps(waybar, ensure_ascii=False))
