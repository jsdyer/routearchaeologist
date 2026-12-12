"""Archive aggregate RouteViews counts at midnight UTC. Never retrieve per-peer records."""
from datetime import date, datetime, timedelta, timezone
import json
import os
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urljoin, urlsplit

OUT = Path(__file__).resolve().parents[1] / 'web' / 'collectors'
BASE = 'https://api.routeviews.org/'
METRICS = ('ipv4_prefix_count', 'ipv6_prefix_count', 'ipv4_peer_count', 'ipv6_peer_count')
NAME = re.compile(r'[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}')
LIMIT = 512000


class Problem(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def read(endpoint, key):
    address = BASE + endpoint
    for _ in range(3):
        time.sleep(0.4)
        try:
            req = Request(address, headers={'User-Agent': 'CoolCode Route Archaeologist (+https://coolcode.ca/routearchaeologist/)',
                                             'Accept': 'application/json', 'Api-Key': key})
            with build_opener(NoRedirect()).open(req, timeout=24) as response:
                raw = response.read(LIMIT + 1)
                if len(raw) > LIMIT:
                    raise Problem('Unexpected response size')
                return json.loads(raw)
        except HTTPError as exc:
            if exc.code not in (301, 302, 307, 308):
                raise Problem(f'RouteViews returned HTTP {exc.code}') from None
            address = urljoin(address, exc.headers.get('Location', ''))
            target = urlsplit(address)
            if target.scheme != 'https' or target.netloc != 'api.routeviews.org' or target.fragment:
                raise Problem('Unrecognized RouteViews redirect')
            if 'guest' in target.path.split('/'):
                raise Problem('RouteViews selected guest access. Check the Actions secret.')
    raise Problem('Unexpected redirect')


def rows(endpoint, key):
    body = read(endpoint, key)
    result = body.get('results')
    if not isinstance(result, list) or len(result) != body['count'] or body.get('next'):
        raise Problem('Incomplete RouteViews table')
    return result


def prepare(records, day):
    values = {}
    for r in records:
        name = r['collector']
        if not NAME.fullmatch(name) or name in values or r['date'] != day + 'T00:00:00Z':
            raise Problem('Unexpected observation or duplicate collector')
        counts = [r[k] for k in METRICS]
        if not all(x is None or type(x) is int and 0 <= x < 10**10 for x in counts):
            raise Problem('Invalid observation')
        values[name] = counts
    return values


def schedule(today, first, monthly):
    if not 2002 <= first <= monthly <= today.year:
        raise Problem('Check snapshot years')
    return [date(y, m, 1).isoformat() for y in range(first, today.year + 1)
            for m in range(1, 13, 1 if y >= monthly else 3) if date(y, m, 1) < today]


def update(now, key, settings, previous):
    sites = dict(previous.get('countries', {}))
    stations = rows('collector/', key)
    for station in stations:
        name = station['name']
        if NAME.fullmatch(name) and re.fullmatch('[A-Z]{2}', station['country'] or ''):
            sites[name] = station['country']
    if len(stations) < 2:
        raise Problem('Too few collector names')
    days = dict(previous.get('observations', {}))
    today = now.date()
    for offset in range(1, 5):
        latest = (today - timedelta(days=offset)).isoformat()
        current = prepare(rows('timeseries/?date=' + latest, key), latest)
        if len(current) >= max(2, len(days.get(latest, {}))):
            break
    else:
        raise Problem('No recent midnight observations')
    if days and latest < max(days):
        raise Problem('Older than the saved edition')
    days[latest] = current
    sampled = set(previous.get('checkedDates', []))
    if type(settings["maxBackfill"]) is not int or not 1 <= settings["maxBackfill"] <= 80:
        raise Problem("Choose a historical batch size from 1 to 80")
    backfill = [d for d in schedule(today, settings['startYear'], settings['monthlyFrom']) if d < latest and d not in sampled and d not in days]
    for i, day in enumerate(reversed(backfill[-settings['maxBackfill']:]), 1):
        observation = prepare(rows('timeseries/?date=' + day, key), day)
        if observation:
            days[day] = observation
        sampled.add(day)
        if i % 10 == 0:
            print(f'Checked {i} earlier sample dates', flush=True)
    return {'countries': sites, 'observations': days, 'checkedDates': sorted(sampled)}


def main():
    key = os.getenv('ROUTEVIEWS_API_KEY', '').strip()
    if not key:
        raise Problem('Missing ROUTEVIEWS_API_KEY')
    target = OUT / 'history.json'
    settings = json.loads((OUT / 'settings.json').read_text())
    data = update(datetime.now(timezone.utc), key, settings, json.loads(target.read_text()) if target.exists() else {})
    days = data['observations']
    status = {'checked': datetime.now(timezone.utc).isoformat(timespec='seconds'),
              'latest': max(days), 'first': min(days), 'samples': len(days), 'stations': len(days[max(days)])}
    target.write_text(json.dumps(data, sort_keys=True, separators=(',', ':')) + '\n')
    (OUT / 'status.json').write_text(json.dumps(status, indent=2) + '\n')
    print('Saved', status['samples'], 'dates with', status['stations'], 'collectors on', status['latest'])


if __name__ == '__main__':
    try:
        main()
    except Problem as exc:
        sys.exit(str(exc))
    except Exception as exc:
        sys.exit('RouteViews check failed. Retain the previous data. ' + type(exc).__name__)
