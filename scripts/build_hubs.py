"""Build src/data/hubs.ts and src/data/hubRunways.json from the OurAirports tables (public domain).

  python3 scripts/build_hubs.py <folder with airports.csv and runways.csv>

The ranking is passengers in 2025, from the list on Wikipedia (ACI World and airport operators), read in December 2026.
"""
import csv, json, sys

RANK = '''ATL KATL 106.30 Atlanta|United States|NA|Atlanta
DXB OMDB 95.19 Dubai|United Arab Emirates|ME|Dubai
HND RJTT 91.68 Tokyo|Japan|AS|Tokyo Haneda
DFW KDFW 85.66 Dallas and Fort Worth|United States|NA|Dallas Fort Worth
PVG ZSPD 84.99 Shanghai|China|AS|Shanghai Pudong
ORD KORD 84.86 Chicago|United States|NA|Chicago O’Hare
LHR EGLL 84.48 London|United Kingdom|EU|London Heathrow
IST LTFM 84.44 Istanbul|Türkiye|EU|Istanbul
CAN ZGGG 83.58 Guangzhou|China|AS|Guangzhou Baiyun
DEN KDEN 82.43 Denver|United States|NA|Denver
DEL VIDP 78.15 Delhi|India|AS|Delhi Indira Gandhi
ICN RKSI 74.13 Seoul|South Korea|AS|Seoul Incheon
LAX KLAX 73.71 Los Angeles|United States|NA|Los Angeles
CDG LFPG 72.03 Paris|France|EU|Paris Charles de Gaulle
PEK ZBAA 70.74 Beijing|China|AS|Beijing Capital
SIN WSSS 69.98 Singapore|Singapore|AS|Singapore Changi
AMS EHAM 68.77 Amsterdam|Netherlands|EU|Amsterdam Schiphol
MAD LEMD 68.12 Madrid|Spain|EU|Madrid Barajas
SZX ZGSZ 66.49 Shenzhen|China|AS|Shenzhen Bao’an
KUL WMKK 63.41 Kuala Lumpur|Malaysia|AS|Kuala Lumpur
FRA EDDF 63.19 Frankfurt|Germany|EU|Frankfurt
BKK VTBS 62.90 Bangkok|Thailand|AS|Bangkok Suvarnabhumi
JFK KJFK 62.63 New York|United States|NA|New York JFK
HKG VHHH 60.99 Hong Kong|Hong Kong|AS|Hong Kong
MCO KMCO 57.68 Orlando|United States|NA|Orlando
BCN LEBL 57.48 Barcelona|Spain|EU|Barcelona El Prat
TFU ZUTF 56.69 Chengdu|China|AS|Chengdu Tianfu
BOM VABB 55.50 Mumbai|India|AS|Mumbai
MIA KMIA 55.31 Miami|United States|NA|Miami
LAS KLAS 54.99 Las Vegas|United States|NA|Las Vegas
CGK WIII 54.95 Jakarta|Indonesia|AS|Jakarta Soekarno–Hatta
SFO KSFO 54.53 San Francisco|United States|NA|San Francisco
DOH OTHH 54.34 Doha|Qatar|ME|Doha Hamad
PKX ZBAD 53.62 Beijing|China|AS|Beijing Daxing
CLT KCLT 53.60 Charlotte|United States|NA|Charlotte
JED OEJN 53.40 Jeddah|Saudi Arabia|ME|Jeddah
SEA KSEA 52.72 Seattle|United States|NA|Seattle–Tacoma
MNL RPLL 52.02 Manila|Philippines|AS|Manila
PHX KPHX 51.62 Phoenix|United States|NA|Phoenix
FCO LIRF 50.87 Rome|Italy|EU|Rome Fiumicino
HGH ZSHC 50.46 Hangzhou|China|AS|Hangzhou Xiaoshan
SHA ZSSS 50.15 Shanghai|China|AS|Shanghai Hongqiao
CKG ZUCK 50.09 Chongqing|China|AS|Chongqing Jiangbei
KMG ZPPP 49.71 Kunming|China|AS|Kunming Changshui
XIY ZLXY 48.54 Xi’an|China|AS|Xi’an Xianyang
SAW LTFJ 48.42 Istanbul|Türkiye|EU|Istanbul Sabiha Gökçen
IAH KIAH 48.13 Houston|United States|NA|Houston Intercontinental
TPE RCTP 47.80 Taipei|Taiwan|AS|Taipei Taoyuan
YYZ CYYZ 47.30 Toronto|Canada|NA|Toronto Pearson
GRU SBGR 47.19 São Paulo|Brazil|SA|São Paulo Guarulhos'''
SURF = {'ASP': 'Asphalt', 'CON': 'Concrete', 'PEM': 'Asphalt on concrete'}
# Rows that are strips, or that OurAirports lacks. Opening and closing dates are checked against each airport's own pages.
SKIP = {('LFPG', '08H')}
LONG = {'ZGGG': 'Guangzhou Baiyun International Airport', 'KATL': 'Hartsfield–Jackson Atlanta International Airport', 'KMIA': 'Miami International Airport'}

src = sys.argv[1].rstrip('/')
ap = {r['ident']: r for r in csv.DictReader(open(f'{src}/airports.csv', encoding='utf8'))}
rows = list(csv.DictReader(open(f'{src}/runways.csv', encoding='utf8')))
num = lambda s: round(float(s)) if s else 0
fix = lambda i: i if len(i.rstrip('LRC')) > 1 else '0' + i  # 6L is written 06L everywhere on the site
hubs, rwy = [], {}
for n, line in enumerate(RANK.split('\n'), 1):
    iata, icao, pax, rest = line.split(' ', 3)
    city, country, region, short = rest.split('|')
    a = ap[icao]
    hubs.append(dict(icao=icao, iata=iata, name=LONG.get(icao, a['name']), short=short, city=city, country=country, region=region,
                     lat=round(float(a['latitude_deg']), 5), lon=round(float(a['longitude_deg']), 5), elev=num(a['elevation_ft']), rank=n, pax=float(pax)))
    out = []
    for r in rows:
        if r['airport_ident'] != icao or r['closed'] == '1' or (icao, r['le_ident']) in SKIP: continue
        co = [r[k] for k in ('le_latitude_deg', 'le_longitude_deg', 'he_latitude_deg', 'he_longitude_deg')]
        s = r['surface'].upper()
        out.append(dict(ids=[fix(r['le_ident']), fix(r['he_ident'])], a=[round(float(co[0]), 6), round(float(co[1]), 6)] if co[0] else None,
                        b=[round(float(co[2]), 6), round(float(co[3]), 6)] if co[2] else None, ft=num(r['length_ft']), w=num(r['width_ft']),
                        s=next((v for k, v in SURF.items() if s.startswith(k)), 'Paved'), d=[num(r['le_displaced_threshold_ft']), num(r['he_displaced_threshold_ft'])]))
    rwy[icao] = sorted(out, key=lambda r: -r['ft'])

j = lambda o: json.dumps(o, ensure_ascii=False)
key = lambda o: '{ ' + ', '.join(f'{k}: {j(v)}' for k, v in o.items()) + ' }'
open('src/data/hubs.ts', 'w', encoding='utf8').write('''/** The 50 busiest airports by passengers in 2025. Written by scripts/build_hubs.py: change that, not this. */
export type Region = 'NA' | 'SA' | 'EU' | 'ME' | 'AS'
export interface Hub { icao: string; iata: string; name: string; short: string; city: string; country: string; region: Region; lat: number; lon: number; /** ft */ elev: number; rank: number; /** millions, 2025 */ pax: number }
export const REGIONS: Record<Region, string> = { NA: 'North America', SA: 'South America', EU: 'Europe', ME: 'Middle East', AS: 'Asia' }
export const HUBS: Hub[] = [
''' + ''.join(f'  {key(h)},\n' for h in hubs) + ''']
export const hub = (code: string) => HUBS.find((h) => h.iata === code.toUpperCase() || h.icao === code.toUpperCase())
/** Pearson has its own page in the regional section. */
export const hubPath = (h: { iata: string }) => (h.iata === 'YYZ' ? '/airports/cyyz' : `/airports/world/${h.iata.toLowerCase()}`)
''')
open('src/data/hubRunways.json', 'w').write('{\n' + ',\n'.join(f'"{k}": {j(v)}' for k, v in rwy.items()) + '\n}\n')
for k, v in rwy.items():
    for r in v:
        if not r['a'] or not r['b']: print('no coordinates', k, r['ids'])
