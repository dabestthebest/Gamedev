import re,sys,html
s=open(sys.argv[1],encoding='utf-8',errors='ignore').read()
title=re.search(r'<title>(.*?)</title>',s,re.S)
print('TITLE:',html.unescape(title.group(1)).strip() if title else '')
# xenforo posts
posts=re.findall(r'data-author="([^"]*)".*?<div class="bbWrapper">(.*?)</div>\s*(?:<div class="js-selectToQuoteEnd">|</article>)',s,re.S)
if not posts:
    # steam discussions
    posts=re.findall(r'<a class="hoverunderline forum_op_author[^>]*>\s*(.*?)\s*</a>.*?<div class="content">(.*?)</div>',s,re.S)
    posts+=re.findall(r'class="hoverunderline commentthread_author_link[^>]*>\s*(?:<bdi>)?(.*?)(?:</bdi>)?\s*</a>.*?<div class="commentthread_comment_text"[^>]*>(.*?)</div>',s,re.S)
for a,b in posts:
    t=re.sub(r'<blockquote.*?</blockquote>','[quote] ',b,flags=re.S)
    t=re.sub(r'<br\s*/?>','\n',t); t=re.sub(r'<[^>]+>','',t)
    t=html.unescape(t).strip()
    t=re.sub(r'\n\s*\n+','\n',t)
    print('---',re.sub(r'<[^>]+>','',a).strip(),':',t[:int(sys.argv[2]) if len(sys.argv)>2 else 700])
