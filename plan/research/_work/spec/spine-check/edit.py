"""Scratch: exact-string replacements with a hard failure when the old text is not found exactly once.
Usage: python3 -I edit.py <file> <pairs.json>"""
import sys, json
path, pairs = sys.argv[1], json.load(open(sys.argv[2]))
s = open(path).read()
for old, new in pairs:
    n = s.count(old)
    if n != 1:
        sys.exit(f"FAILED ({n} matches): {old[:120]!r}")
    s = s.replace(old, new)
open(path, "w").write(s)
print(f"{len(pairs)} replacements applied to {path}")
