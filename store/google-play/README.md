# Google Play — Улетай 1.0.23

Android package: `ru.uletay.app`. Release version code: **60**.

`ru-RU/listing.json` contains the title, short and full descriptions.
`release-notes.txt` contains the production release notes. `graphics/` contains six
1080 × 1920 RGB phone posters and the 1024 × 500 feature graphic.
`ru-RU/store-settings.json` records the category and tags saved in Play Console.
The title remains unchanged; the November 2026 ASO update adds the rock festival,
Udmurtia and Izhevsk context to descriptions and includes the new 1.0.22 features.
Posters use the native application's screens: lineup, chat, voting, artist profile
and tracks, map, and the schedule with its native time slider. The schedule poster
explicitly identifies fictional demo data; the 2027 programme is unpublished.
The initial chat conversation uses fictional people marked as examples.

`data-safety.csv` declares VK OAuth, optional name/account identifier/avatar,
messages, votes and optional food venue reviews, plus the previously declared map location and notification
device identifiers. Account deletion: https://uletayapp.ru/api/chat/account.
Other data deletion requests: https://uletayapp.ru/privacy.

Before uploading, verify the **built APK**, since a local generated Android
project can lag behind `app.json`:

```powershell
node scripts/verify-android-artifact.mjs --apk=android/app/build/outputs/apk/release/app-release.apk --aapt=C:/Users/rom_i/AppData/Local/Android/Sdk/build-tools/36.0.0/aapt.exe
```

The check enforces the package, version/name, arm64 support, and absence of every
permission listed in `android.blockedPermissions`. The release is signed using
the existing upload key. Google Play signs delivered APKs with its own app key.
Credentials, keystores, raw QA captures and API release receipts remain ignored.

The native home video is bundled (`assets/videos/background.mp4`, about 2 MiB)
and does not require a network download. Its Media3 buffer is bounded to 4 MiB;
leaving Home or backgrounding the app pauses and unloads the player immediately.
Push token refresh reuses the native event token, avoiding recursive registration
requests on Android. Both lifecycle and token-rotation regressions are tested.
