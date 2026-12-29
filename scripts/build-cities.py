"""Writes src/lib/cities.ts: the home cities people can pick, biggest first.

From Natural Earth's populated places (public domain). Run: python3 scripts/build-cities.py places.json
"""
import json, re, sys, unicodedata

# Names from the first version stay exactly as they were, so nobody's home breaks.
FIRST = {'Atlanta': 'Georgia', 'Austin': 'Texas', 'Billings': 'Montana', 'Boise': 'Idaho', 'Boston': 'Massachusetts', 'Charlotte': 'North Carolina', 'Chicago': 'Illinois', 'Dallas': 'Texas', 'Denver': 'Colorado', 'Detroit': 'Michigan', 'El Paso': 'Texas', 'Honolulu': 'Hawaii', 'Houston': 'Texas', 'Kansas City': 'Missouri', 'London': 'United Kingdom', 'Los Angeles': 'California', 'Memphis': 'Tennessee', 'Mexico City': 'Mexico', 'Miami': 'Florida', 'Minneapolis': 'Minnesota', 'Nashville': 'Tennessee', 'New Orleans': 'Louisiana', 'New York': 'New York', 'Omaha': 'Nebraska', 'Philadelphia': 'Pennsylvania', 'Phoenix': 'Arizona', 'Portland': 'Oregon', 'Rapid City': 'South Dakota', 'Salt Lake City': 'Utah', 'San Diego': 'California', 'San Francisco': 'California', 'Seattle': 'Washington', 'Spokane': 'Washington', 'Tampa': 'Florida', 'Toronto': 'Canada', 'Vancouver': 'Canada', 'Washington, DC': 'District of Columbia'}
ABBR = dict(x.split('=') for x in 'Alabama=AL,Alaska=AK,Arizona=AZ,Arkansas=AR,California=CA,Colorado=CO,Connecticut=CT,Delaware=DE,Florida=FL,Georgia=GA,Hawaii=HI,Idaho=ID,Illinois=IL,Indiana=IN,Iowa=IA,Kansas=KS,Kentucky=KY,Louisiana=LA,Maine=ME,Maryland=MD,Massachusetts=MA,Michigan=MI,Minnesota=MN,Mississippi=MS,Missouri=MO,Montana=MT,Nebraska=NE,Nevada=NV,New Hampshire=NH,New Jersey=NJ,New Mexico=NM,New York=NY,North Carolina=NC,North Dakota=ND,Ohio=OH,Oklahoma=OK,Oregon=OR,Pennsylvania=PA,Rhode Island=RI,South Carolina=SC,South Dakota=SD,Tennessee=TN,Texas=TX,Utah=UT,Vermont=VT,Virginia=VA,Washington=WA,West Virginia=WV,Wisconsin=WI,Wyoming=WY,District of Columbia=DC,Alberta=AB,British Columbia=BC,Manitoba=MB,New Brunswick=NB,Newfoundland and Labrador=NL,Nova Scotia=NS,Ontario=ON,Prince Edward Island=PE,Québec=QC,Saskatchewan=SK,Yukon=YT,Northwest Territories=NT,Nunavut=NU'.split(','))
SHORT = {'United Kingdom': 'UK', 'United States of America': 'USA', 'United Arab Emirates': 'UAE', 'Czechia': 'Czech Republic', 'Hong Kong S.A.R.': '', 'Macao S.A.R': '', 'Bosnia and Herzegovina': 'Bosnia', 'Congo (Kinshasa)': 'DR Congo', 'Congo (Brazzaville)': 'Congo', 'Dominican Republic': 'Dominican Republic', 'Republic of Serbia': 'Serbia', 'United Republic of Tanzania': 'Tanzania', 'The Bahamas': 'Bahamas', 'eSwatini': 'Eswatini'}
# Smaller places where people race, or big suburbs the source leaves out.
EXTRA = {'Brooklyn, NY': (40.68, -73.94), 'Jersey City, NJ': (40.72, -74.05), 'Fort Collins, CO': (40.59, -105.08), 'Bend, OR': (44.06, -121.31), 'Park City, UT': (40.65, -111.5), 'Moab, UT': (38.57, -109.55), 'Truckee, CA': (39.33, -120.18), 'Leadville, CO': (39.25, -106.29), 'Lake Placid, NY': (44.28, -73.98), 'The Woodlands, TX': (30.17, -95.46), 'Scottsdale, AZ': (33.49, -111.93), 'Tempe, AZ': (33.43, -111.94), 'Henderson, NV': (36.04, -114.98), 'Boulder, CO': (40.01, -105.27), 'Irvine, CA': (33.68, -117.83), 'Santa Monica, CA': (34.02, -118.49), 'Plano, TX': (33.02, -96.7), 'Frisco, TX': (33.15, -96.82), 'Arlington, VA': (38.88, -77.1), 'Naperville, IL': (41.75, -88.15), 'Overland Park, KS': (38.98, -94.67), 'Bellevue, WA': (47.61, -122.2), 'Hoboken, NJ': (40.74, -74.03), 'St. Petersburg, FL': (27.77, -82.64), 'Bentonville, AR': (36.37, -94.21)}

plain = lambda s: unicodedata.normalize('NFD', s).encode('ascii', 'ignore').decode().lower()
rows, seen, left = [], set(), dict(FIRST)
places = [f['properties'] for f in json.load(open(sys.argv[1]))['features']]
for p in sorted(places, key=lambda p: -p['pop_max']):
    name, region, land, iso = p['name'].strip(), p['adm1name'] or '', p['adm0name'], p['iso_a2']
    name = re.sub(r'^Ft\.', 'Fort', re.sub(r'\s+', ' ', name)); name = {'Montréal': 'Montreal', 'Québec': 'Quebec City', 'St.-Jerome': 'Saint-Jérôme'}.get(name, name)
    if name.startswith('Washington') and iso == 'US' and region == 'District of Columbia': name = 'Washington, DC'
    where = region if iso == 'US' else land
    if left.get(name) == where: key = name; del left[name]
    elif name in FIRST and FIRST[name] == where: continue
    elif iso in ('US', 'CA'):
        if p['pop_max'] < (35000 if iso == 'US' else 60000) and p['featurecla'] != 'Admin-1 capital' or region not in ABBR: continue
        key = f'{name}, {ABBR[region]}'
    else:
        near = land in ('United Kingdom', 'Ireland', 'Australia', 'New Zealand')
        if p['pop_max'] < (120000 if near else 700000) and p['featurecla'] != 'Admin-0 capital': continue
        tail = SHORT.get(land, land); key = f'{name}, {tail}' if tail and tail != name else name
    if len(key) > 40 or plain(key) in seen: continue
    seen.add(plain(key)); rows.append((key, round(p['latitude'], 2), round(p['longitude'], 2)))
have = {k for k, *_ in rows}
rows += [(k, *v) for k, v in EXTRA.items() if k not in have]
assert not left, left
body = ''.join(f'  {json.dumps(k, ensure_ascii=False)}: [{a:g},{b:g}],\n' for k, a, b in rows)
us = lambda k: FIRST.get(k) in ABBR or k.rsplit(', ', 1)[-1] in set(list(ABBR.values())[:51])
rows.sort(key=lambda r: not us(r[0]))  # US first, and the sort keeps the biggest on top
body = ''.join(f'  {json.dumps(k, ensure_ascii=False)}: [{a:g},{b:g}],\n' for k, a, b in rows)
bare = ''.join(f'  {json.dumps(k)}: {json.dumps(ABBR.get(v) or dict(Toronto="ON", Vancouver="BC").get(k) or v)},\n' for k, v in FIRST.items() if ',' not in k)
open('src/lib/cities.ts', 'w').write('// Generated by scripts/build-cities.py from Natural Earth. Latitude and longitude of the home cities people can pick, biggest first.\nexport const CITIES: Record<string, [number, number]> = {\n' + body + '};\nexport const CITY_NAMES = Object.keys(CITIES);\n/** Where the cities without a state in their name are. */\nexport const BARE: Record<string, string> = {\n' + bare + '};\n')
print(len(rows), 'cities,', sum(us(k) for k, *_ in rows), 'US')
