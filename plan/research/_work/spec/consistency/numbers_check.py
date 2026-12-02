"""Registry rows vs owning-document rows: cost, strength, era, class, resource, replaces (REG-200 copies)."""
import re
src = open('/home/dabest/gamedev/plan/research/_work/spec/consistency/registry_check.py').read().split('print("Registry lens check")')[0]
g = {}; exec(compile(src, 'rc', 'exec'), g)
REG, ROWS, rname = g['REG'], g['ROWS'], g['rname']
def num(s):
    m = re.match(r"^\s*(\d+)", s or ""); return int(m.group(1)) if m else None
out = []
for i in sorted(REG):
    r = REG[i]['row']
    rc = num(r.get('Cost (production)', ''))
    for d, rows in ROWS.get(i, {}).items():
        if d == 'content-registry.md': continue
        for ln, h, hdr, rr in rows:
            row = dict(zip(hdr, rr))
            for k in ('Cost', 'Cost (production)'):
                if k in row and rc is not None:
                    oc = num(row[k])
                    if oc is not None and oc != rc:
                        out.append(f"{i}: registry cost {r.get('Cost (production)')} vs {d}:{ln} '{row[k]}'")
            if 'CS' in row and i.startswith('unit.'):
                m = re.search(r"CS (\d+)", r.get('Description', ''))
                if m and num(row['CS']) != int(m.group(1)):
                    out.append(f"{i}: registry CS {m.group(1)} vs {d}:{ln} CS {row['CS']}")
            for k in ('RS', 'Bomb.', 'Range', 'Move', 'Sight'):
                if k in row and i.startswith('unit.'):
                    key = {'RS': 'RS', 'Bomb.': 'bombard', 'Range': 'range', 'Move': 'move', 'Sight': 'sight'}[k]
                    m = re.search(rf"{key} (\d+)", r.get('Description', ''))
                    v = num(row[k])
                    if m and v is not None and v != int(m.group(1)):
                        out.append(f"{i}: registry {key} {m.group(1)} vs {d}:{ln} {k} {row[k]}")
            if 'Class' in row and i.startswith('unit.'):
                rcl = r.get('Class', '').strip('`').replace('uclass.', '')
                ocl = row['Class'].strip('`').replace('uclass.', '').replace(' ', '_')
                if rcl != ocl and not (rcl == 'great_person' and ocl == 'great_person'):
                    out.append(f"{i}: registry class {rcl} vs {d}:{ln} {row['Class']}")
            if 'Resource' in row and i.startswith('unit.'):
                m = re.search(r"needs (\w+)", r.get('Description', ''))
                orr = row['Resource'].strip('`- ').replace('res.', '')
                if (m.group(1).lower() if m else '') != orr.lower():
                    out.append(f"{i}: registry resource {m.group(1) if m else '-'} vs {d}:{ln} {row['Resource']}")
            if 'Replaces' in row:
                if (r.get('Replaces') or '').strip() != row['Replaces'].strip():
                    out.append(f"{i}: registry replaces '{r.get('Replaces')}' vs {d}:{ln} '{row['Replaces']}'")
            if 'District' in row and i.startswith('bld.'):
                if r.get('District', '').strip() != row['District'].strip():
                    out.append(f"{i}: registry district {r.get('District')} vs {d}:{ln} {row['District']}")
for o in out: print(o)
print(len(out), 'differences')
