import sys, json, urllib.request, urllib.parse, os, re
# usage: fw.py <outdir> <title> [<title> ...]
out=sys.argv[1]
for t in sys.argv[2:]:
    url='https://civilization.fandom.com/api.php?action=parse&page='+urllib.parse.quote(t)+'&prop=wikitext&format=json&redirects=1'
    req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 research-bot'})
    try:
        d=json.loads(urllib.request.urlopen(req,timeout=30).read())
        txt=d['parse']['wikitext']['*']
        fn=os.path.join(out,re.sub(r'[^A-Za-z0-9]+','_',t)+'.txt')
        open(fn,'w').write(txt)
        print('OK',t,len(txt))
    except Exception as e:
        print('FAIL',t,e)
