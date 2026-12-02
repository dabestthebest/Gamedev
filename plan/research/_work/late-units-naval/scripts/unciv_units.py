import json, sys, re


def strip_comments(s):
    out, i, n, in_str = [], 0, len(s), False
    while i < n:
        c = s[i]
        if in_str:
            out.append(c)
            if c == '\\':
                out.append(s[i + 1]); i += 2; continue
            if c == '"':
                in_str = False
            i += 1
        elif c == '"':
            in_str = True; out.append(c); i += 1
        elif s.startswith('//', i):
            j = s.find('\n', i); i = n if j < 0 else j
        elif s.startswith('/*', i):
            j = s.find('*/', i); i = n if j < 0 else j + 2
        else:
            out.append(c); i += 1
    return ''.join(out)


def load(path):
    txt = strip_comments(open(path).read())
    txt = re.sub(r",(\s*[\]}])", r"\1", txt)
    return json.loads(txt)


if __name__ == '__main__':
    units = load(sys.argv[1])
    keep = set(sys.argv[2].split(','))
    for u in units:
        if u['name'] in keep or ('all' in keep and 'uniqueTo' not in u):
            print(u['name'], '|', u.get('unitType'), '| CS', u.get('strength', ''), '| RS', u.get('rangedStrength', ''),
                  '| rng', u.get('range', ''), '| mv', u.get('movement'), '| cost', u.get('cost'), '| tech', u.get('requiredTech'),
                  '| res', u.get('requiredResource', ''), '| up', u.get('upgradesTo', ''), '| obs', u.get('obsoleteTech', ''),
                  '| uniq', u.get('uniques', ''))
