Artist statistics
=================

Announced artists have independent `Headliner.musicStats` snapshots with Yandex
artist ID, unique monthly listeners, artist likes and the fetch timestamp.
Public Yandex responses do not include a total stream count. Likes must never be
stored or displayed as plays. The UI shows “слушателей за месяц” and “лайков”
without an attribution caption, per the product requirement.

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

CMS editing and both catalog normalizers preserve `musicStats`. Last.fm can keep
updating biographies and tracks; those refreshes do not write the independent
snapshot. UI selectors always prefer it. The public API projects the fresh
monthly audience into the legacy `lastfm.listeners` field for existing apps and
omits legacy artist playcount, since Yandex does not supply it. Existing store
binaries cannot display the new likes label until their next normal update;
no paid native build is required for the API listener refresh.

Run `npm run test:music-stats` to verify schema validation, alias identity,
idempotence, older-snapshot protection, catalog normalization and a simulated
later Last.fm refresh with different counters.
