from datetime import datetime
from ipaddress import ip_network, ip_address
import json
from pathlib import Path
import unittest

from scripts.build import replay, BASE


class Replay(unittest.TestCase):
    def setUp(self):
        self.data = json.loads((Path(__file__).parents[1] / 'web/youtube.json').read_text())

    def test_timeline(self):
        events = self.data['events']
        times = [datetime.fromisoformat(self.data['date'] + 'T' + e['time']) for e in events[1:]]
        self.assertEqual(times, sorted(times))
        self.assertEqual((times[-1] - times[0]).total_seconds(), 134 * 60)
        self.assertIn(1, events[1]['routes'])
        self.assertNotIn(1, events[-1]['routes'])

    def test_ranges(self):
        broad, rival, same, low, high = [ip_network(r['prefix']) for r in self.data['routes']]
        self.assertEqual(rival, same)
        self.assertTrue(rival.subnet_of(broad))
        self.assertEqual(list(rival.subnets()), [low, high])
        self.assertIn(ip_address(self.data['address']), high)

    def test_static_replay(self):
        html = replay(self.data)
        self.assertIn(BASE + 'youtube-2008/', html)
        self.assertIn(self.data['source'], html)
        self.assertIn('left:25.0%;width:25.0%', html)
        self.assertIn('left:37.5%;width:12.5%', html)
        for i, event in enumerate(self.data['events'], 1):
            self.assertIn(f'id="step-{i}"', html)
            self.assertIn(event['title'], html)
