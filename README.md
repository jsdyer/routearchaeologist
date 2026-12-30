# Route Archaeologist

<!-- coolcode:guide -->
Replay the 2008 YouTube incident and watch two networks announce the same address block. Switch off the smallest routes to see why the answer can differ across networks. For a live example, select a public DNS address and compare two paths. Compare collectors shows how many address blocks each observed. Choose 1M IPv4 prefixes to see the first saved sample over a million at LINX and in Singapore. Set aside the LINX-only prefixes supplied by one peer in July 2024 and see whether the total still reaches a million. Try a different target, then switch to IPv6 or count the peers supplying each view.
<!-- /coolcode:guide -->

[CoolCode.ca/routearchaeologist](https://coolcode.ca/routearchaeologist/) is a browser explorer for the BGP history of public IP addresses, CIDR prefixes and ASNs. Start with TELUS AS852, Bell Canada AS577 or Vidéotron AS5769, or enter a network and a UTC date range. Choose among the returned prefixes to inspect an origin timeline. Shortcuts find the block with the most observed origins or intervals in the returned data. Select View paths on an interval to request a snapshot at its start and check the actual timestamp returned. The app compares observed origins and visibility and exports the selected prefix's intervals as CSV.

Use **Inspect BGP snapshot** to see the recorded origins and AS paths for an IP or prefix. Leave the date blank for the latest snapshot, or supply a date to request midnight UTC. For an ASN, use the latest announced-prefix list to filter IPv4 and IPv6 prefixes and open their path snapshots. **Check current RPKI** opens CoolCode’s RPKI Guard with the selected origin and prefix filled in.

## Explore without a lookup

[Replay the YouTube routing incident](https://coolcode.ca/routearchaeologist/youtube-2008/) reconstructs six stages from the [RIPE NCC case study](https://www.ripe.net/about-us/news/youtube-hijacking-a-ripe-ncc-ris-case-study/). The story works offline with the built files. All stages are readable without JavaScript. With JavaScript, select an address and decide whether the example router accepts the /25 announcements. The highlighted blocks are the most specific accepted matches. A tie leaves route selection to local policy. Bar widths represent address counts. The 134 minutes use the case study’s minute labels. The replay does not measure individual disruption. Step links preserve the time and start new visitors with the original address and both /25s enabled.

[ASN Canada](https://coolcode.ca/asn-canada/) is a Canadian registration and address directory. [Atlas Canada](https://coolcode.ca/atlas-canada/) follows measured traceroutes. Here the live path view compares advertised AS sequences, counts reporting collector sessions and highlights the exact ending two sequences share. Repeated entries are preserved. Length counts AS entries, including repeats. A session may appear under more than one path. These counts cannot measure traffic or physical distance.

## Compare collector histories

Open [Compare collectors](https://coolcode.ca/routearchaeologist/?view=collectors) for a local comparison of two RouteViews perspectives. The first saved IPv4 samples at or above one million prefixes are 1,003,388 at LINX on 1 July 2024 and 1,000,721 in Singapore on 1 October 2024. Actual crossings can fall between sample dates. Choose your own milestone, play through the dates, click a point, select a country’s collectors in the ranked list or save the comparison as a link or CSV. The date slider moves one observation at a time. The chart uses elapsed time.

[What made the July 2024 difference?](https://coolcode.ca/routearchaeologist/?view=collectors&date=2024-07-01&target=1000000) On 29 December 2026, the RouteViews team clarified how it reads the MRT RIB dumps and provided aggregate results from comparing [LINX](https://archive.routeviews.org/route-views.linx/bgpdata/2024.07/RIBS/rib.20240701.0000.bz2) with [Singapore](https://archive.routeviews.org/route-views.sg/bgpdata/2024.07/RIBS/rib.20240701.0000.bz2) at 00:00 UTC on 1 July 2024. The metric `ipv4_prefix_count` counts each distinct prefix once across all peers in one collector snapshot. The metric `ipv4_rib_count` counts individual entries, so a prefix seen from 40 peers contributes 40 entries. No forwarding table is involved.

Both collectors saw 989,615 prefixes. Another 13,773 appeared only at LINX and 2,330 only in Singapore. Of the LINX-only prefixes, 7,952 came exclusively from AS267613. Subtracting just those 7,952 from 1,003,388 leaves 995,436, which is 4,564 short of one million. This illustrates how the mix of peers affects the result. It neither models a network failure nor changes the recorded milestones, plotted data or CSV. The overlap comes from RouteViews’ separate comparison. The aggregate time series alone cannot supply these details. The example in `web/samples.mjs` appears only when the collector pair, metric, date and both totals match, in either order. Recheck the evidence and matching tests if those totals change.

The [University of Oregon RouteViews Project](https://www.routeviews.org/) publishes aggregate [time series](https://api.routeviews.org/timeseries/?date=2026-12-08) and a [collector directory](https://api.routeviews.org/collector/). Join each time series row’s `collector` to directory `name` and retain its UTC date. Country labels reflect directory metadata at the latest check. Counts describe each collector’s perspective. A prefix can be visible in many views. Peer counts may include several connections from the same network. A change in coverage may reflect contributors joining or leaving. These are unsuitable measures of traffic volume or access quality.

A sample includes only rows stamped exactly 00:00:00 UTC on that date. Even a few seconds of offset can leave a gap. Zeros stay zero. In the CSV, an empty field means a missing observation. The project stores no per-peer information in the RouteViews archive. Saved observations live in `web/collectors/history.json`, with counts ordered by IPv4 prefixes, IPv6 prefixes, IPv4 peers and IPv6 peers. The separate `web/collectors/status.json` records the last successful check, available date range and collector count on the latest day.

### Refresh the observations

Set `ROUTEVIEWS_API_KEY` in the repository's GitHub Actions secrets. The trusted main branch workflow **Refresh RouteViews observations** checks the [RouteViews API](https://api.routeviews.org/docs/) every Wednesday at 10:17 UTC or via **Run workflow**. It passes the key in the Api-Key header. Directories and dated aggregate tables are the only inputs. No visitor query goes to RouteViews. The collector adds a recent midnight observation and checks any earlier dates due under the sampling settings. When validation succeeds it saves the tables and dispatches the existing Pages build. An error leaves the published archive intact.

To change sampling, edit `web/collectors/settings.json`. `startYear` starts quarterly checks on the first of January, April, July and October, and `monthlyFrom` starts monthly checks. For instance, set `monthlyFrom` to 2024 to fill in the intervening months from that year. Each run checks up to `maxBackfill` (1 to 80) previously untested earlier dates. Dates without matching midnight records are listed in `checkedDates` so the next run can move on. To retry a missing historical date, remove it from that list. Keep existing observations. New collector names are picked up automatically. Commit the settings and run the refresh from main. With the secret set privately in your environment, run `python3 scripts/routeviews.py` for a local refresh.

## Expand or customize

Edit the named examples in `web/index.html`. The `data-snapshot` buttons request the latest paths or announced prefixes. The `data-example` buttons use the selected history dates. The replay uses the sourced event sequence and ranges in `web/youtube.json`, static markup in `scripts/build.py` and example address controls in `web/replay.mjs`. Keep the selected address within the original /22 when editing those controls. Rebuild and test before publishing to main. GitHub Pages deploys the generated site, including its sitemap.

## Build and test

```sh
python3 scripts/build.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000/ after starting the server. The build copies the static application to `dist/`. All app assets use relative URLs. Live lookups go directly from the browser to RIPEstat on submission or when following a shared lookup URL. The RIPEstat view needs no API key. The collector view uses the saved archive and can be built offline. The UI can also open an original Routing History JSON response saved on your device. Imported files stay in the browser.

## Data and interpretation

The [RIPEstat Routing History](https://stat.ripe.net/docs/data-api/api-endpoints/routing-history.html) endpoint uses [RIPE RIS](https://ris.ripe.net/) route collectors. The app requests normalized visibility and shows the number of full-feed peers observing each interval. If RIPEstat returns a server error, the app retries for peer counts and marks missing percentages as unavailable. Different origins may overlap in the sampled record. Gaps can reflect the collectors’ view or the minimum peer threshold. For traffic path geography, compare with traceroute measurements. Timestamps are UTC and the response can use collector-aligned time boundaries.

[BGP State](https://stat.ripe.net/docs/data-api/api-endpoints/bgp-state.html) identifies routes seen by each collector and peer session. A network may peer with more than one collector, so the session count reflects the samples returned by RIPEstat. [Announced Prefixes](https://stat.ripe.net/docs/data-api/api-endpoints/announced-prefixes.html) describes observations at its latest returned time, filtered by the chosen full-feed peer minimum. RPKI results concern current authorization, including when the selected routing observation is historical.

The app requests an API soft limit of 1,500 rows and caches up to eight lookups in memory per open page. Prefer a focused prefix or short date range if the source warns about volume, times out, or rate-limits. Use the exact source request link to inspect RIPEstat's own response. The RIPE NCC's [API usage rules](https://stat.ripe.net/docs/data-api/ripestat-data-api) and [RIPEstat terms](https://www.ripe.net/about-us/legal/ripestat-service-terms-and-conditions/) apply. The explorer is an independent noncommercial demonstration.
