import json,sys
f=sys.argv[1]
for i,line in enumerate(open(f)):
    try: d=json.loads(line)
    except: continue
    m=d.get('message',{})
    c=m.get('content')
    if isinstance(c,str):
        print(f"[{i}] {m.get('role')} TEXT: {c[:300]}")
        continue
    if not isinstance(c,list): continue
    for b in c:
        t=b.get('type')
        if t=='text': print(f"[{i}] {m.get('role')} TEXT: {b['text'][:1500]}")
        elif t=='tool_use': print(f"[{i}] TOOL_USE: {json.dumps(b.get('input'))[:600]}")
        elif t=='tool_result':
            cc=b.get('content')
            if isinstance(cc,list): cc=' '.join(x.get('text','') for x in cc if isinstance(x,dict))
            print(f"[{i}] RESULT: {str(cc)[:400]}")
