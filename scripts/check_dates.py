import csv

f = open(r'c:\Users\pc\Desktop\project pfe\GAB_0012toGAB_0016.csv', encoding='utf-8-sig')
for _ in range(6):
    f.readline()
r = csv.DictReader(f)
dates = set()
for row in r:
    dates.add(row['Collection Time'].strip().strip('"')[:10])
print("Dates:", sorted(dates))
print("Count:", len(dates))
f.close()
