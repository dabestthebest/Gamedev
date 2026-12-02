# Print the wikitext of a downloaded MediaWiki parse JSON file (untrusted data; printed only).
import json, sys
for path in sys.argv[1:]:
    with open(path, encoding="utf-8") as f:
        d = json.load(f)
    if "parse" not in d:
        print(path, "NO PARSE", str(d)[:200]); continue
    print("=====", d["parse"].get("title"))
    print(d["parse"]["wikitext"]["*"])
