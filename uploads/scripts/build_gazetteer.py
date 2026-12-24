"""Build the read-only ROOTS gazetteer. Run from repo root with the dump folder as argv[1]."""
import json
import sqlite3
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "uploads"))
from backend.gazetteer import key, district_key, DATABASE

folder = Path(sys.argv[1])
def rows(name):
    for line in (folder / (name + ".txt")).read_text("utf8").splitlines():
        if line and not line.startswith("#"):
            yield line.split("\t")

countries = {r[0]: r for r in rows("countryInfo")}
states = {r[0]: r[1] for r in rows("admin1CodesASCII")}
districts = {r[0]: r for r in rows("admin2Codes")}
out = DATABASE.with_suffix(".tmp")
out.unlink(missing_ok=True)
db = sqlite3.connect(out)
db.executescript("""
CREATE TABLE countries(code TEXT PRIMARY KEY, name TEXT, iso TEXT);
CREATE TABLE points(id INTEGER PRIMARY KEY, country TEXT, name TEXT, state TEXT, district TEXT, lat REAL, lng REAL, population INTEGER);
CREATE TABLE names(country TEXT, term TEXT, id INTEGER, PRIMARY KEY(country, term, id)) WITHOUT ROWID;
""")
db.executemany("INSERT INTO countries VALUES (?,?,?)", [(r[0], r[4], r[1]) for r in countries.values()])

def point(pid, cc, name, state, district, lat, lng, pop, aliases):
    db.execute("INSERT INTO points VALUES (?,?,?,?,?,?,?,?)", (pid,cc,name,state,district,lat,lng,pop))
    terms = {key(a) for a in [name,*aliases]}
    if pid < 0:
        terms.update(district_key(a) for a in [name,*aliases])
    db.executemany("INSERT OR IGNORE INTO names VALUES (?,?,?)", [(cc,t,pid) for t in sorted(terms) if t])

seats = {}
with zipfile.ZipFile(folder / "cities500.zip").open("cities500.txt") as data:
    for raw in data:
        r = raw.decode().strip().split("\t")
        cc = r[8]
        if cc not in countries:
            continue
        state_id = cc + "." + r[10]
        district_id = state_id + "." + r[11]
        state = states.get(state_id,"")
        d = districts.get(district_id)
        pop = int(r[14] or 0)
        aliases = [r[2],*[a for a in r[3].split(",") if not a.isascii() and len(a) >= 2]]
        if r[1] == "New York City":
            aliases.append("New York")
        point(int(r[0]),cc,r[1],state,d[1] if d else "",r[4],r[5],pop,aliases)
        if d:
            seats[district_id] = max(seats.get(district_id,()),(r[7]=="PPLA2",pop,r[4],r[5]))
india = json.loads((root/"roots/src/map/indiaDistrictPoints.json").read_text("utf8"))
boundaries = {(key(s),district_key(n)):(lat,lng) for s,n,lat,lng in india}
for code, (_,name,ascii_name,gid) in districts.items():
    cc = code.split(".")[0]
    state = states.get(code.rsplit(".",1)[0],"")
    coords = boundaries.pop((key(state),district_key(name)),None) if cc=="IN" else None
    if not coords and code in seats:
        coords = seats[code][2:]
    if coords:
        point(-int(gid),cc,ascii_name if cc=="IN" else name,state,name,*coords,0,[name,ascii_name])
for i,(s,n,lat,lng) in enumerate(india):
    if (key(s),district_key(n)) in boundaries:
        point(-100000000-i,"IN",n,s,n,lat,lng,0,[])
db.commit()
print(db.execute("SELECT count(distinct country),sum(id>0),sum(id<0) FROM points").fetchone())
print(db.execute("SELECT * FROM countries WHERE code NOT IN (SELECT country FROM points)").fetchall())
db.execute("VACUUM")
db.close()
out.replace(DATABASE)
print(DATABASE.stat().st_size)
