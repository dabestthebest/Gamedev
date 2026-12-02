import re,sys,html
t=open(sys.argv[1],encoding='utf-8',errors='ignore').read()
m=re.search(r'<article.*?</article>',t,flags=re.S)
if m: t=m.group(0)
t=re.sub(r'<script.*?</script>','',t,flags=re.S); t=re.sub(r'<style.*?</style>','',t,flags=re.S)
t=re.sub(r'<(br|/p|/h[1-6]|/li|/pre|/div|/tr)[^>]*>','\n',t)
t=re.sub(r'<[^>]+>','',t); t=html.unescape(t)
lines=[l.strip() for l in t.split('\n') if l.strip()]
open(sys.argv[2],'w').write('\n'.join(lines))
print(sys.argv[2], len('\n'.join(lines)))
