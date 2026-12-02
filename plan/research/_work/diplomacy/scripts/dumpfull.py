import json,sys
f=sys.argv[1]
for i,line in enumerate(open(f)):
    try: d=json.loads(line)
    except: continue
    m=d.get('message',{})
    c=m.get('content')
    if not isinstance(c,list): continue
    for b in c:
        t=b.get('type')
        if t=='tool_use': print(f"\n===[{i}] TOOL_USE: {json.dumps(b.get('input'))}")
        elif t=='tool_result':
            cc=b.get('content')
            if isinstance(cc,list): cc=' '.join(x.get('text','') for x in cc if isinstance(x,dict))
            print(f"---[{i}] RESULT:\n{cc}")
        elif t=='text' and m.get('role')=='assistant': print(f"\n===[{i}] ASSISTANT: {b['text']}")
