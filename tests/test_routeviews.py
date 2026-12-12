from datetime import datetime, timezone
from unittest import TestCase
from unittest.mock import patch
from urllib.error import HTTPError
from scripts import routeviews as rv


class Archive(TestCase):
    day = '2026-12-11'

    def entry(self, name='route-views.sg'):
        return dict(collector=name, date=self.day+'T00:00:00Z',
                    ipv4_prefix_count=88, ipv6_prefix_count=0, ipv4_peer_count=8, ipv6_peer_count=3,
                    extra='unused')

    def test_aggregate(self):
        self.assertEqual(rv.prepare([self.entry()], self.day), {'route-views.sg': [88, 0, 8, 3]})

    def test_invalid(self):
        for bad in [self.entry('bad,name'), dict(self.entry(), date=self.day+'T00:00:03Z'),
                    dict(self.entry(), ipv6_prefix_count=-1), dict(self.entry(), ipv6_prefix_count=False)]:
            with self.assertRaises(rv.Problem):
                rv.prepare([bad], self.day)
        with self.assertRaises(rv.Problem):
            rv.prepare([self.entry(), self.entry()], self.day)

    @patch('scripts.routeviews.read')
    def test_partial(self, read):
        read.return_value = dict(count=10, results=[self.entry()], next='page 2')
        with self.assertRaises(rv.Problem):
            rv.rows('timeseries/', 'TEST')

    @patch('scripts.routeviews.rows')
    def test_prior_data_retained(self, rows):
        rows.side_effect = [[dict(name='route-views.sg',country='SG'),dict(name='new',country='CA')],[self.entry(),self.entry('new')],[]]
        old = {'observations': {'2010-01-01': {'old': [10,5,0,1]}}}
        saved = rv.update(datetime(2026,12,12,tzinfo=timezone.utc),'TEST',
                          dict(startYear=2017, monthlyFrom=2026, maxBackfill=1),old)
        self.assertEqual(saved['observations']['2010-01-01'], old['observations']['2010-01-01'])
        self.assertIn('new', saved['observations'][self.day])
        self.assertEqual(saved['checkedDates'],['2026-12-01'])
        self.assertNotIn('2026-12-01',saved['observations'])

    @patch('scripts.routeviews.time.sleep')
    @patch('scripts.routeviews.build_opener')
    def test_reject_foreign_redirect_and_guest(self, opener, sleep):
        for redirect in ['https://other.example/path', '/guest/timeseries/']:
            client=opener.return_value
            client.reset_mock()
            client.open.side_effect=HTTPError(rv.BASE+'timeseries/',302,'',{'Location':redirect},None)
            with self.assertRaises(rv.Problem):
                rv.read('timeseries/', 'test')
            self.assertEqual(client.open.call_count, 1)
