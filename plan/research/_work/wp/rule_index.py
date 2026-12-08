"""Build a compact index of every rule ID in the design documents and architecture.md.

Usage: python3 -I rule_index.py <repo_docs_dir> <out_md> <out_json>
"""
import json, os, re, sys

docs_dir, out_md, out_json = sys.argv[1], sys.argv[2], sys.argv[3]
files = [os.path.join(docs_dir, 'architecture.md')] + sorted(
    os.path.join(docs_dir, 'design', f) for f in os.listdir(os.path.join(docs_dir, 'design'))
    if f.endswith('.md') and f != 'README.md')
rule_re = re.compile(r'^\s*(?:[-*]\s*)?\*\*([A-Z]{2,6}-\d{3}[a-z]?)\*\*(.*)$')
index, lines, definitions = {}, [], {}
for path in files:
    name = os.path.basename(path)
    section = ''
    entries = []
    for number, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = raw.rstrip('\n')
        if line.startswith('#'):
            section = line.lstrip('#').strip()
            continue
        m = rule_re.match(line)
        if m:
            rid = m.group(1)
            location = f'{name}:{number}'
            if rid in definitions:
                sys.exit(f'{location}: duplicate definition of {rid} (first at {definitions[rid]})')
            definitions[rid] = location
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
