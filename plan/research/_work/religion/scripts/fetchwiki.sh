#!/bin/bash
# usage: fetchwiki.sh OUTDIR "Page name" ...
out="$1"; shift
for p in "$@"; do
  fn=$(echo "$p" | sed 's/[^A-Za-z0-9]/_/g')
  enc=$(python3 -I -c 'import sys,urllib.parse;print(urllib.parse.quote(sys.argv[1].replace(" ","_")))' "$p")
  curl -s -m 40 -A "Mozilla/5.0 (X11; Linux x86_64) research-script/1.0" "https://civilization.fandom.com/api.php?action=parse&page=${enc}&prop=wikitext&format=json&redirects=1" -o "$out/$fn.json"
  python3 -I -c 'import json,sys
d=json.load(open(sys.argv[1]))
if "parse" in d:
  open(sys.argv[2],"w").write(d["parse"]["wikitext"]["*"]); print("OK",sys.argv[1],len(d["parse"]["wikitext"]["*"]))
else: print("ERR",sys.argv[1],str(d)[:200])' "$out/$fn.json" "$out/$fn.txt"
done
