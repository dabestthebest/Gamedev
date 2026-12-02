import json,sys
d=json.load(open(sys.argv[1]))
if 'parse' in d: print(d['parse']['wikitext']['*'])
else: print(d)
