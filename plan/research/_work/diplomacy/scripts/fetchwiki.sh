#!/bin/bash
# usage: fetchwiki.sh outdir host "Title 1" "Title 2" ...
out="$1"; shift; host="$1"; shift
for t in "$@"; do
  fn=$(echo "$t" | tr ' /()' '____')
  curl -s -m 40 -A "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36" -G "https://$host/api.php" --data-urlencode "action=parse" --data-urlencode "page=$t" --data-urlencode "prop=wikitext" --data-urlencode "redirects=1" --data-urlencode "format=json" -o "$out/$fn.json"
  python3 -I -c '
import json,sys
p=sys.argv[1]
try:
    d=json.load(open(p))
    if "parse" in d:
        w=d["parse"]["wikitext"]["*"]
        open(p[:-5]+".txt","w").write(w)
        print("OK",d["parse"]["title"],len(w))
    else:
        print("ERR",p,str(d)[:150])
except Exception as e:
    print("EXC",p,e)
' "$out/$fn.json"
done
