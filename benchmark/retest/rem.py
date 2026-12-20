from catalog import *
pending={r['id'] for r in csv.DictReader(open('ledger.csv')) if r['classification']=='unconfirmed'}
missing=pending-set().union(*(set(row[1]) for row in json.load(open('upstream.json'))))
if __name__=='__main__':
 for r in rules:
  if r['id'] in missing:print(r['id'],r['name'][:44],str(r.get('bad_example') or '')[:42].replace('\n',' '))
