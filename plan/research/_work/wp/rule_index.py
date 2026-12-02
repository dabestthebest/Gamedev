"""Build a compact index of every rule ID in the design documents and architecture.md.

Usage: python3 -I rule_index.py <repo_docs_dir> <out_md> <out_json>
"""
import json, os, re, sys

docs_dir, out_md, out_json = sys.argv[1], sys.argv[2], sys.argv[3]
files = [os.path.join(docs_dir, 'architecture.md')] + sorted(
    os.path.join(docs_dir, 'design', f) for f in os.listdir(os.path.join(docs_dir, 'design'))
    if f.endswith('.md') and f != 'README.md')
rule_re = re.compile(r'\b([A-Z]{2,6}-\d{3}[a-z]?)\b')
index, lines = {}, []
for path in files:
    name = os.path.basename(path)
    section = ''
    seen = set()
    entries = []
    for raw in open(path, encoding='utf-8'):
        line = raw.rstrip('\n')
        if line.startswith('#'):
            section = line.lstrip('#').strip()
            continue
        # A rule is defined where its ID starts a line, a table row or a bold label.
        m = re.match(r'^\s*(?:[-*]\s*)?(?:\|\s*)?(?:\*\*)?([A-Z]{2,6}-\d{3}[a-z]?)(?:\*\*)?\b(.*)$', line)
        if m and m.group(1) not in seen:
            rid = m.group(1)
            seen.add(rid)
            text = re.sub(r'\s+', ' ', m.group(2)).strip(' |:*.-')
            entries.append({'id': rid, 'section': section, 'text': text[:140]})
    index[name] = entries
    lines.append(f'## {name} ({len(entries)} rules)')
    cur = None
    for e in entries:
        if e['section'] != cur:
            cur = e['section']
            lines.append(f'### {cur}')
        lines.append(f"- {e['id']}: {e['text']}")
    lines.append('')
json.dump(index, open(out_json, 'w'), indent=1)
open(out_md, 'w').write('\n'.join(lines))
print('rules per file:', {k: len(v) for k, v in index.items()}, 'total', sum(len(v) for v in index.values()))
