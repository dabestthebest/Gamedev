"""Survey: list every markdown table whose first column holds a content ID, per design document."""
import re, glob, os, sys
D = "/home/dabest/gamedev/plan/repo/docs"
files = sorted(glob.glob(f"{D}/design/*.md")) + [f"{D}/architecture.md"]
def cells(line):
    body = line.strip()
    body = body[1:] if body.startswith("|") else body
    body = body[:-1] if body.endswith("|") and not body.endswith("\\|") else body
    return [c.strip().replace("\\|", "|") for c in re.split(r"(?<!\\)\|", body)]
def tables(text):
    heading, lines = "", text.splitlines(); i = 0
    while i < len(lines):
        l = lines[i]
        if l.startswith("#"): heading = l.lstrip("#").strip()
        if l.startswith("|") and i + 1 < len(lines) and re.match(r"^\|[-:| ]+\|$", lines[i + 1].strip()):
            hdr = cells(l); rows = []; start = i + 1; i += 2
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(cells(lines[i])); i += 1
            yield start, heading, hdr, rows; continue
        i += 1
for f in files:
    t = open(f).read()
    for ln, h, hdr, rows in tables(t):
        n = sum(1 for r in rows if re.match(r"^`[a-z]+\.[a-z0-9_]+`", r[0]))
        if n:
            print(f"{os.path.basename(f)}:{ln} [{h[:40]}] n={n} hdr={hdr}")
