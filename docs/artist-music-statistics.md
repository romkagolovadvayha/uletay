Artist statistics
=================

Announced artists have independent CMS-only `Headliner.musicStats` snapshots
with Yandex artist ID, unique monthly listeners, artist likes and the timestamp.
The owner explicitly requested the existing API fields, UI and labels unchanged:
`lastfm.listeners` receives artist `likesCount`; `lastfm.playcount` receives
`stats.lastMonthListeners`. This is a legacy product mapping, not a claim that
monthly listeners are streams or that likes measure monthly audience. Internal
statistics and provenance are omitted from the public API. Existing store apps
and the website receive new numbers without a native build or visual changes.

The verified catalog identities are in `cms/data/yandex-artist-ids.json`. Verify
the official artist link before adding a mapping; searching by name alone can
select unrelated artists (Bardak, Bagira, Stigmata and BEARWOLF have namesakes).
The reviewed release snapshot is `cms/data/yandex-artist-stats.json`.

From `cms/`, `npm run headliners:sync-yandex` fetches current data and previews the
changes. In the production environment, add `-- --apply-production` to save.
The command refuses unknown artist IDs, checks returned identity, retries
temporary network errors, validates the complete snapshot and saves a private
catalog backup. A failed request saves nothing. It merges only statistics into
the latest locked catalog; app ballots, images, genres and Last.fm profiles are
preserved. `--from-snapshot` applies the reviewed release data without networking.
Deployments run this import idempotently and never replace a newer snapshot with
an older one; a snapshot for a different festival is skipped.

CMS editing and catalog normalization preserve `musicStats`. Last.fm can keep
updating biographies and tracks; those refreshes do not write the independent
snapshot. The public API applies the product mapping after all Last.fm merging,
so even a newer Last.fm timestamp cannot replace these counters. Client screens
and public field names remain exactly as before. No attribution caption is added.

Run `npm run test:music-stats` to verify schema validation, alias identity,
idempotence, older-snapshot protection, unchanged API shape, old-client catalog
normalization and a simulated later Last.fm refresh with different counters.
