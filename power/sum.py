import json,sys,collections
d=collections.defaultdict(dict)
for l in open(sys.argv[1]):
    try: o=json.loads(l)
    except: continue
    r=o['r']; d[json.dumps(o['cfg'],sort_keys=True)][r['seed']]=r['power']
for k,v in sorted(d.items(),key=lambda kv:-sum(kv[1].values())/len(kv[1])):
    print(f"{sum(v.values())/len(v):7.1f}  {dict(sorted(v.items()))}  {k}")
