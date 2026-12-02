#!/bin/bash
# usage: fetchwiki.sh outdir "Page 1" "Page 2" ...
out="$1"; shift
mkdir -p "$out"
for p in "$@"; do
  f="$out/$(echo "$p" | sed 's/[ /()]/_/g' ).json"
  curl -s -m 60 -A "Mozilla/5.0 (X11; Linux x86_64) research-bot" -G "https://civilization.fandom.com/api.php" \
    --data-urlencode "action=parse" --data-urlencode "page=$p" --data-urlencode "prop=wikitext" --data-urlencode "format=json" -o "$f"
  python3 -I -c "
import json,sys
d=json.load(open(sys.argv[1]))
if 'parse' in d:
    open(sys.argv[1][:-5]+'.txt','w').write(d['parse']['wikitext']['*'])
    print('ok', sys.argv[1], len(d['parse']['wikitext']['*']))
else:
    print('ERR', sys.argv[1], str(d)[:200])
" "$f"
  sleep 0.5
done
