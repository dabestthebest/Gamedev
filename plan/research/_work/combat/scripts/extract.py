import json, sys
for path in sys.argv[1:]:
    try:
        d = json.load(open(path))
    except Exception as e:
        print("ERR", path, e); continue
    if 'parse' not in d:
        print("NOPARSE", path, str(d)[:200]); continue
    t = d['parse']['wikitext']['*']
    out = path.rsplit('.',1)[0] + '.txt'
    open(out,'w').write(t)
    print(path, d['parse'].get('title'), len(t))
