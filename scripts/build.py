#!/usr/bin/env python3
"""Build the browser explorer and a source-linked, offline historical replay."""
from html import escape
from ipaddress import ip_network
import json
from pathlib import Path
import shutil

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "dist"
BASE = "https://coolcode.ca/routearchaeologist/"


def chart(data, event, number):
    lines = []
    outer = ip_network(data['routes'][0]['prefix'])
    for key in event['routes']:
        route = data['routes'][key]
        net = ip_network(route['prefix'])
        left = (int(net.network_address) - int(outer.network_address)) * 100 / outer.num_addresses
        width = net.num_addresses * 100 / outer.num_addresses
        lines.append(f'''<div class="range" data-prefix="{net}" data-network="{escape(route['network'])}">
          <div class="range-text"><b>{escape(route['network'])} · AS{route['asn']}</b>
          <span>{net} · {net.num_addresses:,} addresses</span></div>
          <div class="track"><span style="left:{left}%;width:{width}%"></span></div>
          <small></small></div>''')
    when = event['time'] + ' UTC' if event['time'] else 'Before 18:47 UTC'
    return f'''<article id="step-{number}" class="step"><p class="eyebrow mono">24 FEB 2008 · {when} · {number} OF 6</p>
      <h2>{escape(event['title'])}</h2><p>{escape(event['text'])}</p>
      <div class="bars">{''.join(lines)}</div></article>'''


def replay(data):
    steps = ''.join(chart(data, event, i) for i, event in enumerate(data['events'], 1))
    tabs = ''.join(f'<a class="chip" href="#step-{i}">{event["time"] or "Before"}</a>'
                   for i, event in enumerate(data['events'], 1))
    return f'''<!doctype html>
<html lang="en-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>How YouTube traffic changed course in 2008 · Route Archaeologist</title>
<meta name="description" content="Replay the February 2008 YouTube BGP hijack in six steps. Compare address ranges and see why different networks could choose different routes.">
<link rel="canonical" href="{BASE}youtube-2008/"><link rel="stylesheet" href="../style.css">
<script type="module" src="../replay.mjs"></script><script defer src="/assets/tool-metrics.js" referrerpolicy="no-referrer"></script></head>
<body><header class="mast"><nav class="wrap nav"><a href="../">← Route Archaeologist</a><a href="https://coolcode.ca/">CoolCode.ca</a></nav></header>
<main class="wrap story"><p class="mono eyebrow">A ROUTING INCIDENT · 24 FEBRUARY 2008</p>
<h1>Why some YouTube traffic went to Pakistan</h1>
<p>For just over two hours, a routing announcement sent some requests for YouTube to another network. Follow one web address through the changes. Choose a time or use Next to move through the day.</p>
<section class="panel replay" aria-label="Replay the announcements">
<div class="section-head"><nav class="quick" aria-label="Event time in UTC">{tabs}</nav>
<div class="result-actions" id="moves" hidden><button class="secondary" id="previous">Previous</button><button class="primary" id="next">Next</button></div></div>
<div id="stages" aria-live="polite">{steps}</div>
<p class="note">Each bar spans the addresses in an announcement. Read left to right from 208.65.152.0 to 208.65.155.255. A larger slash number means a smaller block.</p>
<div id="experiment" hidden><div class="quick"><label>Follow an address <select id="address"><option>{data['address']}</option><option>208.65.153.42</option><option>208.65.152.42</option></select></label>
<label id="filter"><input type="checkbox" id="accept" checked> Accept the /25 routes</label></div>
<p id="decision" role="status"></p><p class="note">The vertical mark locates the selected address. Of the routes a network accepts, the smallest block containing the address takes priority. The other two addresses are examples within the range.</p></div></section>
<h2>What the replay can tell you</h2>
<p>This reconstruction follows the <a href="{escape(data['source'])}">RIPE NCC case study</a>. Times are in UTC to the minute. The diagram assumes a router receives and accepts the announcements shown unless you switch off the /25s. It omits other routes and propagation delays. Bar width measures address space. It cannot tell us how much traffic moved or how many people lost access.</p>
<p><a href="../#q=208.65.153.0%2F24&amp;from=2008-02-23&amp;to=2008-02-26&amp;peers=1">Request the historical /24 observations from RIPEstat</a>. The live lookup sends this prefix and dates to RIPEstat. Its sampling intervals can miss short events. Use the case study for the detailed sequence.</p>
<p><a href="../">Explore another address</a> · <a href="https://coolcode.ca/asn-canada/">Browse Canadian networks</a> · <a href="https://coolcode.ca/atlas-canada/">Follow a measured internet path</a></p></main></body></html>'''


if __name__ == '__main__':
    if OUT.exists():
        shutil.rmtree(OUT)
    shutil.copytree(ROOT / "web", OUT)
    story = OUT / 'youtube-2008'
    story.mkdir()
    (story / 'index.html').write_text(replay(json.loads((OUT / 'youtube.json').read_text())))
    (OUT / 'sitemap.xml').write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>{BASE}</loc></url>
  <url><loc>{BASE}youtube-2008/</loc></url>
</urlset>
''')
    print(f"Built {OUT}")
