# Beta release evidence

This record preserves historical candidates and the latest preparation result at the end. No item below authorizes publication.

## Historical v60 review — 2026-09-29

Reviewed artifact: `/Users/hgp/DeepSeek/desktop-voice-port/voicemesh-dsh-voice-0.1.2-desktop-v60.tgz`.

| Item | Evidence | Result |
| --- | --- | --- |
| Identity | 30 MB; SHA-256 `9335deaa221e849d69eeeabd88a74bdcf2461acb36b333594bcd374486027f5a` | Historical reference only; not a reviewed beta candidate. |
| Manifest consistency | Root package names host/client `0.1.2-desktop-v46`; bundled host/client manifests name `0.1.2-alpha.4`. | Fail: release provenance is ambiguous. |
| Package contents | `tar -tzf` reports 2,243 entries, including 223 source maps, 872 TypeScript files, 459 paths under `src`/`test`/`tests`, two `.tsbuildinfo` files, three `.gitmodules`, and one `.github` workflow. | Fail: it does not meet the artifact-content requirement. |
| Credential text scan | No configured credential or private-key pattern was found in archive text by the limited pattern scan. | This is not a complete secret audit and does not clear the candidate. |
| Rights and notices | Composer's bundled manifest says `private: true` and `license: MIT`; its repository has no license text. Harness-policy is covered by the containing Harness repository's MIT LICENSE, which the wrapper retains. The archive contains 84 license/notice-named files, but no aggregated shipped notice or recorded Composer-owner distribution decision. | Fail: distribution rights and notice obligations remain open. |

The source documentation independently records that Composer terms and required third-party notices are unresolved. Its statement is the controlling release status until the owner records a decision.

## Registry readiness — 2026-09-29

`npm whoami --registry=https://registry.npmjs.org/` returned `ENEEDAUTH`. `npm view @voicemesh/dsh-voice version` returned `E404`, which can mean unpublished or inaccessible. This host cannot establish npm scope ownership or publish authorization. The package-scope owner must supply that evidence at the publish decision.

## Frozen candidate record

### Rejected candidate: `0.1.2-beta.0` — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/desktop-voice-port/voicemesh-dsh-voice-0.1.2-beta.0.tgz`; SHA-256 `9948dba62f16d81eee58d919602a62f628f7c8c0b6929321b7bb82f64d628bd6`; 29 MB and 1,311 archive entries. Its build record identifies Harness `a2e96135c85e4b7ae6fb20175517c8bcb14ee424` with dirty-diff SHA-256 `3363da3c4df2b1aebd957be8fe82b29b4c1d9f708e9c5f93013b8bb8a9baa396`, and Composer `42335e247313bdbb00e8dc62464ba6979da2ef76` with dirty-diff SHA-256 `499fc7150410e74ed1d994ea878db1f4c4c70a65a96c397504c1ca445bc8aac9`.

The root dependency versions agree with the bundled manifests: Composer `0.2.0`, policy `0.1.1`, host/client `0.1.2-alpha.4`, `ws` `8.21.0`, `zod` `4.4.3`, and libsamplerate `2.1.2`. Archive names contain no source maps, source test files, `.gitmodules`, `.github`, or `.tsbuildinfo` files, and the limited configured-secret/private-key scan produced no match.

This candidate is rejected because the installed web server exposes the following from the packaged client module:

- developer paths in `//#region` comments, including `/private/tmp/dsh-beta-deps/...` and `/Users/hgp/DeepSeek/deepseek-harness-latest/...`;
- a `sourceMappingURL` directive; and
- a 1,043,477-byte source map at the referenced plugin URL, returned with HTTP 200 and embedded source content.

The tarball omits a Composer license text and a consolidated NOTICE. Harness-policy is covered by the containing Harness repository's MIT LICENSE, retained at the wrapper root. Its README says it is a private validation artifact and that Composer licensing/notices remain pending.

### Isolated stock-Harness validation: `0.1.2-beta.0`

Using npm `@deepseek-ai/dsh@0.1.7-rc.2` and new homes under `/tmp`, `dsh plugin --profile voicemesh-beta-web add file:<candidate>` succeeded. `dsh --profile voicemesh-beta-web --dump-config` contained the `voice-host` and `voice-client` rows and the Connection row injected `webServer`. The web server started on loopback, its authenticated HTML preloaded `@deepseek-ai/dsh-voice-client/client.js`, and the module endpoint returned JavaScript. `node scripts/check-setup.mjs <authenticated-launch-url>` passed its six provider-status operations, local model discovery, and unauthenticated rejection without changing credentials. Removal succeeded and the subsequent composed configuration had no voice rows.

No provider credentials were configured. A real voice turn, interruption, standby, and persisted-history check was therefore not run; this remains required for a candidate that clears the artifact and rights blockers.

### Candidate artifact review: `0.1.2-beta.1` — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/desktop-voice-port/voicemesh-dsh-voice-0.1.2-beta.1.tgz`; SHA-256 `3e1cf99e637d2f4294fa9d810f28ac72a8345cf2aef4e52a10efb06c60a830cf`; 29 MB and 1,311 archive entries. Its root manifest and component provenance match the beta.0 component versions, with a revised client SHA-256 `27c9c132add88482e52b76668042368af1f744a4cf48ee9bddcd150fe1db4d4b`.

The archive contains no source-map files, source test files, `.gitmodules`, `.github`, or `.tsbuildinfo` files. The limited configured-secret/private-key scan produced no match. A new isolated npm Harness `0.1.7-rc.2` installation, composed config, web HTML preload, and setup probe all passed as they did for beta.0.

The stock module server exposes a source map even though the tarball contains none. It returns HTTP 200 and 1,208,547 bytes, but its one source and one `sourcesContent` entry map only the already-served compiled client JavaScript. The metadata/content review found zero TypeScript sources, developer-path prefixes, private-key/configured-key/token markers, conversation-log markers, or nested source-map directives. This map does not block beta.1.

Beta.1 remains unavailable for publication: the Composer license text and owner distribution decision, aggregate NOTICE, release-facing README, npm scope authorization, and credentialed voice smoke are still open.

### Next candidate

Any candidate rebuilt to include the missing release materials requires a fresh archive, served-module, and isolated-install review.

### Reviewed candidate: `0.1.2-beta.2` — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/desktop-voice-port/voicemesh-dsh-voice-0.1.2-beta.2.tgz`; SHA-256 `33f0f5741b0fae71e6ef65f9ee353c33ea9ebbe9eb001fc6d0c59d2aec76a7c4`; 29 MB and 1,312 archive entries. The root manifest declares the candidate version and includes its `README.md`, `LICENSE`, and `NOTICE`; its bundled component versions and provenance hashes match beta.1.

The archive contains no source-map files, source test files, `.gitmodules`, `.github`, or `.tsbuildinfo` files. The limited configured-secret/private-key scan produced no match. The served-map review passed the revised gate: one `/plugins/` JavaScript source and one compiled-JavaScript content entry; zero developer paths, TypeScript source paths/syntax, private-key/configured-key/token markers, or conversation-log markers.

Using a new isolated home and npm `@deepseek-ai/dsh@0.1.7-rc.2`, installation succeeded. The composed configuration contains both voice rows and the Connection row injects `webServer`. The web HTML preloads the voice client module. `node scripts/check-setup.mjs <authenticated-launch-url>` passed its six provider-status operations, local-model discovery, and unauthenticated rejection without changing credentials. Removal succeeded and the subsequent composed configuration had no voice rows.

This is the reviewed technical candidate. It is not publish-ready: Composer's owner has not supplied a canonical license text/attribution or an explicit distribution decision; npm scope authorization is unavailable on this host; and no test credential was supplied for the required real voice turn, interruption, standby, and persisted-history smoke. The existing Harness home has active Web/Desktop processes and a shared writable credential store, so it is not an isolated smoke target. Use a separate `DSH_HOME`, a dedicated revocable test credential, and a browser microphone grant for that smoke. The package remains `private: true` until the package-scope owner makes the publish decision.

### Rejected candidate: `0.1.2-beta.3` — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/desktop-voice-port/voicemesh-dsh-voice-0.1.2-beta.3.tgz`; SHA-256 `be1443fd0352d2fb1a7c30bbf751adefa6d1c81b8953c039689bea420e59a17a`. The archive review passed beta.2's checks and the README no longer links to unshipped `docs/` files.

In a separate owner-only Harness home with an unread credential-file copy, the browser loaded the exact candidate on npm Harness `0.1.7-rc.2` and reported `@deepseek-ai/dsh-voice-client: pending (waiting for service: chatInputVisibility)`. No provider call or microphone permission was requested; the server and temporary credential copy/home were stopped and deleted.

This is an API incompatibility, not a missing wrapper row. `chatInputVisibility` exists only in uncommitted local Harness source; it is not a feature removed from published Harness. The earlier private voice integration used a Chat renderer override plus a pending-message slot, both introduced on the voice branch; that mechanism did not carry into the newer published Chat implementation. The current bundle's dependency on the local service violates the composition-only requirement. Published Chat has no visibility-rule consumer, and its pending rows are private to Chat; registering a VoiceMesh service alone cannot reproduce the behavior. A replacement Chat plugin would have to track a particular Harness release, while child-session coding delegation would change task context and result handling. The implementation route remains undecided. Activation stops at this first missing dependency, so later compatibility remains unverified.

The npm `next` tag advanced to `@deepseek-ai/dsh@0.2.0-rc.2` on 2026-09-29, but the published `@deepseek-ai/dsh-client-ui-chat@0.2.0-rc.2` client bundle also lacks `chatInputVisibility`; this newer prerelease does not clear the activation blocker.

### Stock-Web wrapper composition check: `0.1.0-alpha.1` — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1790700587173/voicemesh-dsh-voice-0.1.0-alpha.1.tgz`; SHA-256 `ba75d83c780189d0232992210ecf0f28bfbc89690733c5e3227e202289b9c16d`.

The generated bundle patch retains its `connection` override (`inject: [webRuntime, webServer]`) and then inserts the VoiceMesh rows. In a fresh isolated `DSH_HOME`, npm `@deepseek-ai/dsh@0.1.7-rc.2` initialized the stock `web` profile. Installation, `dsh --profile web --dump-config`, and `dsh --profile web --no-open --host 127.0.0.1 --port 0` succeeded. The composed configuration showed the patched published `connection` row and both VoiceMesh rows. `node scripts/check-setup.mjs <authenticated-local-launch-url>` passed six provider-status operations, local-model discovery, and unauthenticated rejection without changing credentials.

An earlier 405 result came from a custom `voice-release` profile initialized from Web. That profile is not the Phase 3 target and does not invalidate the stock-Web result.

Browser activation was then checked in a second fresh isolated stock-Web home for this exact SHA-256. The authenticated Chrome page displayed the VoiceMesh **Finish voice setup** UI. Browser-console inspection found no `chatInputVisibility` text or pending-service diagnostic; the DOM contained no pending-service text. The only VoiceMesh warning was realtime startup without configured credentials. No microphone permission, credentials, or provider call was used. This clears the beta.3 client-activation blocker for this alpha artifact, but not the remaining live-voice, rights, notice, or npm-scope blockers.

### Alpha artifact security review — 2026-09-29

The exact alpha archive has 16 entries. Its root manifest is `@voicemesh/dsh-voice@0.1.0-alpha.1`, remains `private: true`, and depends on host/client bundles at that same version; both child manifests match. `provenance.json` records source version `0.1.2-alpha.4` for both components with host/client SHA-256 values. The archive contains zero source-map files, `src`/`test` paths, `.gitmodules`, `.github` paths, or `.tsbuildinfo` files. The limited text scan found zero configured-key or private-key matches.

This artifact fails the developer-path gate. Its bundled client JavaScript contains a developer-path match. In a fresh isolated npm Harness `0.1.7-rc.2` stock-Web installation, the authenticated HTML named `@deepseek-ai/dsh-voice-client/client.js`; its served module returned HTTP 200, contained a developer-path match, and referenced a served map. That map returned HTTP 200 and contains developer-path matches and `sourcesContent`. The archive must be rebuilt and this exact-archive/served-module review repeated before release.

The limited conversation-log heuristic matched compiled client and host JavaScript, but did not identify configured credentials or a persisted user conversation. It is not a substitute for a content review after the developer-path/map failure is fixed. The browser activation result does not clear this artifact-security failure.

### Repacked alpha artifact security review — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1790701048320/voicemesh-dsh-voice-0.1.0-alpha.1.tgz`; SHA-256 `99f492046866f47bf779b3473afdc0a60a5a9a5cc28b71853235610971d76a30`.

This repack strips Rolldown `//#region` provenance comments from the copied client JavaScript and excludes Python bytecode caches from the copied local runtime. The exact archive has 15 entries and zero developer-path, source-map, `src`/`test`, `.gitmodules`, `.github`, `.tsbuildinfo`, configured-key, or private-key matches. The same limited conversation-log heuristic still matches compiled host/client code; it did not identify configured credentials or persisted user conversation data.

The exact artifact installed and activated in a fresh isolated npm Harness `0.1.7-rc.2` stock `web` profile. Its authenticated page displayed **Finish voice setup**, with no `chatInputVisibility` or pending-service diagnostic. Keyless setup checks passed six provider-status operations, local-model discovery, and unauthenticated rejection.

The served module and its HTTP-200 map contain two developer-path matches and map `sourcesContent`, but a fresh npm Harness `0.1.7-rc.2` stock-Web run without VoiceMesh produces the same two module and map matches. Both are `installGuidePathExample` fields from the published stock plugin-manager client; neither appears in the packed VoiceMesh client. This establishes that the matches are baseline Harness output rather than a VoiceMesh artifact leak. The map remains an upstream composite-module behavior, so the next registry-install review should compare its VoiceMesh contribution again.

### Composer license retention — 2026-09-29

Artifact: `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1790712906393/voicemesh-dsh-voice-0.1.0-alpha.1.tgz`; SHA-256 `f264305e572629b7ee904de0361aef4455fb961db6110c527e62ef11b96b2dfb`.

The Composer owner confirmed MIT distribution with `Copyright (c) 2026 Hopeton Palmer`. Composer now has its canonical `LICENSE`, and this wrapper retains the same text as `LICENSE-COMPOSER`. The exact archive contains root `LICENSE`, `LICENSE-COMPOSER`, and `NOTICE`; its NOTICE attributes Composer `0.2.0` and identifies known bundled runtime dependencies. The exact bundle still does not retain the third-party license texts for `eventsource-parser` (MIT), `zod` (MIT), `ws` (MIT), and `@msgpack/msgpack` (ISC). That notice-retention gap, npm scope authorization, and user-run live voice validation remain publication blockers.

In a fresh isolated npm Harness `0.1.7-rc.2` stock `web` profile, the exact archive installed and its composed configuration contained both VoiceMesh rows. The server started on loopback, and `node scripts/check-setup.mjs <authenticated-local-launch-url>` passed six provider-status operations, local-model discovery, and unauthenticated rejection without writing credentials.

| Required item | Candidate evidence |
| --- | --- |
| Path, SHA-256, source identities, and manifest version table | Latest candidate is `0.1.0-alpha.1`, SHA-256 `99f492046866f47bf779b3473afdc0a60a5a9a5cc28b71853235610971d76a30`; its component source versions/provenance are recorded above. |
| Archive content, served-module, and credential review | Archive review passed for the latest alpha under the stated limited scans. Its two served developer-path matches and map `sourcesContent` match a fresh stock Harness baseline and are not attributable to VoiceMesh. |
| Stock Harness activation | Latest alpha activated on npm Harness `0.1.7-rc.2` stock `web` with no `chatInputVisibility` pending-service diagnostic. |
| Live voice turn, interruption, standby, persisted history | Pending; use test credentials only and record the Harness version, OS, and browser. |
| README and release instructions | Latest wrapper README, NOTICE, and Composer license identify MIT Composer distribution; third-party license texts remain pending. |

## Current private Desktop candidate — 2026-10-04

The isolated Harness Dev Desktop profile uses `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791094363321/voicemesh-dsh-voice-0.1.0-alpha.1.tgz`, SHA-256 `35d087d7b3a4b62169023233c6bd8cf36e29382554fd80393e39520109a10413`. Its root and bundled manifests use `0.1.0-alpha.1` and remain private. The package builder recorded local Harness voice-host and voice-client source version `0.1.7-alpha.2`; this is not a published stock-Harness compatibility claim.

The exact archive contains the compiled wrapper, host, client, local-runtime files, Cordis patch, provenance, README, LICENSE, LICENSE-COMPOSER, and NOTICE. A bounded archive scan found no credentials, `.env` files, source maps, developer paths, or private Composer source. Composer built, the focused voice-default test passed, and the isolated Desktop app loaded the wrapper with Voice settings showing wake off and standby after 15 seconds. The owner confirmed that keys work and reported a successful live test. The report does not establish interruption, standby, persisted history, removal/restart, or equivalent behavior on stock Web with this exact artifact.

On 2026-10-04, `npm whoami` returned `ENEEDAUTH`. Third-party license texts identified in NOTICE are still absent from the archive. This artifact therefore remains a private test package and is not approved for npm publication.

### Clean published-Web check — 2026-10-04

The exact Desktop-tested tarball installed into a fresh `DSH_HOME` at `/Users/hgp/.dsh-voice-stock-clean-20261004` with published `@deepseek-ai/dsh@0.2.0-rc.2`. Plugin inventory showed the wrapper installed and enabled, and the voice credential route was present. In a new session, however, the empty composer rendered only disabled Send: the `voice-mic-dock` contribution did not appear. Typing enabled Send and clearing returned to disabled Send. A second browser diagnostic on the disposable profile reproduced the missing mic and found no Harness or VoiceMesh activation error in the console. The stock-Web install therefore fails the required composer acceptance check; no provider call or live voice test was attempted there. The disposable server was stopped, and the separate Desktop and Web profiles were left unchanged.

The cause was the generated patch's replacement of a `voice-client` row absent from the stock profile. The packager now inserts that row under `connection`. The rebuilt private archive is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791123672317/voicemesh-dsh-voice-0.1.0-alpha.1.tgz` (SHA-256 `7393d8a02ca700f46fb3f6757357adcf206b401316b37fc9d4d5472a19c8dcce`). In the same clean stock-Web home, `--dump-config` showed both `voice-host` and `voice-client`. Browser verification on port 3905 showed one Start voice chat control and no Send for an empty draft, Send and no mic after typing, and the mic again after clearing. An unauthorized credential-status request returned 401. The server was stopped; no provider call or key was used. This clears the stock-Web composer blocker for this archive. The working Desktop profile still has the earlier archive; this archive has not been installed or checked there.

### Official Desktop download check — 2026-10-04

The official DeepSeek macOS download (`https://download.deepseek.com/desktop/dsh-latest-macos-arm64.dmg`, SHA-256 `7c32c459c403d8a035ac60600f240ed2025312f0a7afde283f454f30ec4ed96e`) was verified as a notarized Developer ID build from Hangzhou DeepSeek Artificial Intelligence Co., Ltd, version `0.2.0-rc.2`. It was copied to an isolated app location and launched with an isolated `DSH_HOME`; the host process confirmed that home. The same VoiceMesh archive was installed and enabled there. A fresh session showed the mic for an empty draft, Send while text was present, and the mic again after clearing. The client contribution therefore works in the official Desktop build.

In the keyless check, Voice settings displayed `Could not save or load voice credentials on the host. Re-enter any missing key before refreshing.` No key or provider call was used, so this check did not establish whether configured voice worked. The owner subsequently reported that Desktop works after adding provider keys. The isolated test app was stopped, and the earlier working Desktop profile was not changed by this check. Live behavior of this exact isolated archive was not independently verified.

### VoiceMesh Plugins setup check — 2026-10-04

The private archive `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791137218595/voicemesh-dsh-voice-0.1.0-alpha.1.tgz` has SHA-256 `4b5dfea955a428adca95e2f3da8939dec25a1a2274d16c194569d30dc70c1472`. Its client bundle carries the VoiceMesh integration-source marker and registers `plugins.bundle.config` and `plugins.bundle.activation`; it does not register the former Settings section or automatic setup overlay. The packager reads the client source from this repository and the host source from the Harness checkout without writing there.

In a fresh isolated published Harness `0.2.0-rc.2` Web profile, both VoiceMesh rows loaded. Enabling VoiceMesh from the Plugins list with no configured provider showed **Finish voice setup**. **Later** dismissed it; switching the bundle off and on showed it again. **Go to setup** opened VoiceMesh's bundle detail with the existing Voice settings form and two running components. The empty composer showed one voice control, typing showed Send instead, and clearing restored the voice control. The test used no provider key or paid call and stopped its disposable Web server. The matching official Desktop check was not run because the Mac was locked; the working Web and Desktop profiles were not changed.

## Publish decision

### Beta.1 candidate review — 2026-10-06

The current private candidate is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791263565004/voicemesh-dsh-voice-0.1.0-beta.1.tgz`, SHA-256 `1005f950a0352ab123b154c0e6d36175455b733884f51d473e1f02ae280e1715`. Its root manifest is `@voicemesh/dsh-voice@0.1.0-beta.1` and bundles the host and client components at that package version. The packager generated `THIRD_PARTY_LICENSES` with 53 dependency entries from the selected build inputs, including FluidVAD's Silero notice and the published `micromark-extension-gfm-table@2.1.2` license. The archive also retains root LICENSE, LICENSE-COMPOSER, and NOTICE.

A bounded scan of all 24 archive files found no source maps, `.env` or private-key files, source/test directories, absolute `/Users/hgp/` paths in text, common API-key or private-key patterns, or session/transcript log files. This is an archive-content scan, not a proof that every possible secret pattern is absent. The served composite browser module and third-party attribution completeness have not been independently reviewed.

The exact archive was installed in a new isolated stock-Web home, `/Users/hgp/.dsh-voice-stock-license-20261006`, with published `@deepseek-ai/dsh@0.2.0-rc.2`. A fresh keyless session showed one voice control for an empty draft, Send while typing, and the voice control again after clearing. No key or provider call was used, and the isolated server was stopped afterward. This verifies plugin activation and composer control on stock Web for this tarball; it does not verify a live voice turn, interruption, standby, or transcript history. The earlier Desktop live-voice report concerned a different archive.

The same isolated home was restarted with the exact tarball. `scripts/check-setup.mjs` passed six credential-status operations, local-model discovery, and an unauthenticated 401 without changing credentials. The normal plugin removal command succeeded; after another restart, its profile manifest, lockfile, and configuration had no VoiceMesh package or voice rows. No provider call was made. The remaining behavior not verified on this tarball is a live voice turn, interruption, standby, and persisted transcript history.

`npm whoami` returned `ENEEDAUTH` on 2026-10-06. This reviewed candidate remained private and was not published.

### Publishable beta.1 candidate — 2026-10-06

After copying the full source README into the package and adding an explicit `--public` packager option, the publishable candidate is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791264235164/voicemesh-dsh-voice-0.1.0-beta.1.tgz`, SHA-256 `ee4bb2d77dc55f0da06ef0462287e3c8e9342035abba3185e66b8d23abdfa698`. Its root manifest has no `private` field and sets `publishConfig.access` to `public`. The packed README matches the source and lists realtime, pipeline, and DeepSeek conversational-model choices.

A bounded review of this exact 24-file archive found no source maps, source/test directories, `.env` or key files, session/transcript logs, absolute `/Users/hgp/` paths in text, or common API-key/private-key patterns. It contains LICENSE, LICENSE-COMPOSER, NOTICE, and 53 generated third-party license entries. The archive was installed in a new isolated stock-Web home at `/Users/hgp/.dsh-voice-public-live-20261006` using published `@deepseek-ai/dsh@0.2.0-rc.2`; the package was enabled and its server ran on port 3906. The keyless setup probe passed six credential-status operations, local-model discovery, and unauthenticated 401 without changing credentials. Browser automation was blocked from direct unauthenticated localhost navigation, so this exact tarball has no independent browser mic check; the preceding private tarball passed that check. No provider call has been made with this archive.

### Final publishable beta.1 test candidate — 2026-10-06

The README was corrected to state the supported realtime and pipeline providers and the limits of the exact public artifact. The final test tarball is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791264367648/voicemesh-dsh-voice-0.1.0-beta.1.tgz`, SHA-256 `12cf3a9319804ff1966227230549908ab53230a53f6d6ac636ed8d412f090d21`. Its root manifest has no `private` field and requests public npm access; the packed README is byte-identical to the source. A repeat bounded scan found no flagged paths or common secret patterns among its 24 files, and it retains 53 third-party license entries.

This exact tarball is installed and enabled in a new isolated published `@deepseek-ai/dsh@0.2.0-rc.2` stock-Web home, `/Users/hgp/.dsh-voice-public-final-20261006`, running on port 3906 for owner live testing. The authenticated launch URL is stored locally with file mode `0600`. No provider key or paid call has been used in that profile yet. The earlier keyless browser mic check and restart/removal check were on the preceding private artifact; browser automation could not directly navigate to the authenticated page for this final tarball. `npm whoami` last returned `ENEEDAUTH`; publication awaits npm login and the owner's live test result.

### Missing-key prompt candidate — 2026-10-06

The current publishable tarball is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791265336841/voicemesh-dsh-voice-0.1.0-beta.1.tgz`, SHA-256 `bfb4d92a2af89e1a7fa3ded8c020023fbca3ad06df464fe46c30796b63e7071e`. A focused TypeScript package build passed after adding tap-time active-provider credential checks. Its 24-file archive includes the full source README and 53 third-party license entries; a bounded scan found no flagged developer paths, maps, logs, source/test directories, or common key patterns. The root manifest remains publishable with public access and no `private` field.

The archive was installed only in a new isolated stock-Web home, `/Users/hgp/.dsh-voice-public-mic-20261006`, on port 3910, leaving the 3906 live-test profile untouched. In the authenticated browser, tapping Start voice chat without the selected GPT Live key showed the missing OpenAI API key dialog; Go to setup opened the existing Voice settings form with Speech & Voice expanded. After selecting Gemini Live and closing the dialog, another voice-button tap named the missing Gemini API key. No provider call or key entry was made. The settings form currently opens inside the popup because published Harness navigation is available to plugins only during initial activation; it does not navigate to the Plugins detail page. The user's acceptance of that placement is pending.

Do not publish while any frozen-candidate entry is pending or while the rights, notices, and npm scope evidence remain unresolved. A candidate that repeats the v60 content or manifest failures is rejected.

## Public beta.3 preparation — 2026-10-13

The source package is `@voicemesh/dsh-voice@0.1.0-beta.3` at plugin commit `6da0038`. Packaging used clean Harness source commit `a2e96135c85e4b7ae6fb20175517c8bcb14ee424` for voice build inputs and the canonical Composer checkout at `/Users/hgp/Projects/voicemesh-composer`. Composer was at commit `eecb2b8` with uncommitted changes; its built runtime hash was `6d9585f5af628b650f3cb3462612b216c5d639fd57c15069039f2b6b9f896faf`. Node was `v26.8.2`. The published Harness runtime used for the separate compatibility smoke was `@deepseek-ai/dsh@0.2.0-rc.2`.

The clean-source preflight tarball is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791942507190/voicemesh-dsh-voice-0.1.0-beta.3.tgz`, SHA-256 `49db5ae091f7ad5fc027c8c921ff5b767d4dfdaf4487647cea48d452a4e817c9`. Its public-access manifest omits `private`, names the host and client components at beta.3, and includes MIT license and support metadata. The packaged locale title is **Voice Conversation**. The 24-file archive contains README, icon, locale, provenance, root and Composer licenses, NOTICE, and generated third-party license texts. A bounded scan found no TypeScript source, declarations, source maps, build directories, common credential patterns, absolute developer paths, or `sourceMappingURL` directives. This scan does not establish the absence of every possible secret.

Composer's bundle, type, and boundary build passed; the plugin source check passed for 124 files; clean Harness runtime bundles and the plugin's public packaging command succeeded. The clean Harness `build:lib:host` and `build:lib:client` TypeScript commands failed. A focused rerun found 76 host diagnostics, all in tests, and 69 client diagnostics: stale test imports, fixtures, and API mocks plus one locationless TS2878 project-output wiring error. None identified a production VoiceMesh source error; these commands cannot be claimed as passing. The published `dsh-v0.2.0-rc.2` source tag does not contain the voice client, host, or local-runtime build inputs and could not be used as the packaging checkout.

The exact tarball installed and enabled in a fresh isolated Web profile running published Harness `0.2.0-rc.2`. Its config had voice-host and voice-client rows; the Plugins panel showed **Voice Conversation v0.1.0-beta.3**, both components running, the settings editor, and a **Start voice chat** control in an empty composer. The keyless setup probe passed six provider-status requests and local-model discovery and received 401 for unauthenticated credential status. No provider key, microphone grant, paid call, or current user profile was used; the disposable server and profile were removed.

This remains a preparation artifact, not an approved npm release. The Composer source changes must be reviewed and committed or rebuilt from a clean reviewed state; the exact archive has no credentialed live-turn, interruption, standby, transcript-history, reconnection, or official Desktop smoke result. `npm whoami` returned `ENEEDAUTH`, so `@voicemesh` publication rights are unverified. The GitHub source repository became public after a 20-commit Gitleaks scan found no leaks; an unauthenticated request to its page returned HTTP 200. No npm publication has occurred.

## Public beta.3 candidate — 2026-10-14

The agreed README is at clean plugin commit `de4ce563f194ebfe3dffa050f730074e0af4d72b`, pushed to public `hopetonp/voicemesh-dsh-voice`. The single Composer source is clean at `b630ecc8e2b5a40d84a08992c3e3b7b8ecb34554`, version `0.2.17`; pinned Harness voice build inputs are at `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`. Composer build, plugin source check, and the package script's staged TypeScript and runtime builds passed. The published Harness runtime used for compatibility checks was `@deepseek-ai/dsh@0.2.0-rc.2`.

The reviewed archive is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791952477601/voicemesh-dsh-voice-0.1.0-beta.3.tgz`, SHA-256 `e3db0ec404a9a8b5f96e0e203cdaf1b128e3490c6da5315838a5169267158b5d`. Its provenance records Composer `0.2.17` and build hash `6d9585f5af628b650f3cb3462612b216c5d639fd57c15069039f2b6b9f896faf`. The 23-entry public-access archive contains the README, icon, locale, provenance, both licenses, NOTICE, and generated third-party licenses. A bounded scan found no source files, maps, selected credential or developer-path markers, or source-map directives. `npm publish --dry-run --tag beta --access public` accepted the exact archive and reported 23 entries.

A fresh disposable Web profile running published Harness `0.2.0-rc.2` installed this archive. The plugin was enabled with both components running, the settings editor and voice control appeared, six credential-status checks and local-model discovery passed, and an unauthenticated credential request returned 401. No key or paid provider call was used; the disposable server and home were removed.

The running Harness Dev Electron app installed this exact archive in its existing isolated test home, `/Users/hgp/.dsh-desktop-final-test-20261004`, replacing beta.2. After app and Host restart, Plugins showed **Voice Conversation v0.1.0-beta.3** with both components running, General, Voice provider, and Conversation editor sections, a GPT Live `gpt-live-1` model choice, and a voice control in the composer. All three editor sections could be collapsed. The installed `lib/client.js` SHA-256 `6550e9deb3c5128db55365da1602f9c84e2ab57e063653f1e04b5473815ef246` matched the archive member exactly. This was a development Electron build, not an official signed Desktop build. No live provider call was made during these checks.

The free npm `@voicemesh` organization now exists with `hopetonp` as owner; `npm whoami` returned `hopetonp`. `npm view @voicemesh/dsh-voice@0.1.0-beta.3` still returned E404 before publication. The exact archive has not yet passed a credentialed live turn, interruption, standby, or reconnection check.

### Renamed beta.3 archive — 2026-10-14

The owner selected the displayed name **Voice Conversation by Hopeton**. Plugin commit `a943cf82db4c02c004530625b4add5ed973de91e` updates the package locale, README, and release heading; the earlier `e3db0ec4` archive is superseded. Composer remains clean at `b630ecc8e2b5a40d84a08992c3e3b7b8ecb34554` (`0.2.17`), and the pinned Harness source remains `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`. Composer build, plugin source check, and staged client/host TypeScript and bundle builds passed again.

The new archive is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791953027126/voicemesh-dsh-voice-0.1.0-beta.3.tgz`, SHA-256 `ce20ef11e88183120ffac5e4840ce7a1f28a087e244b8543972d720f8f4ecef0`. Its 23 entries contain the required files and public-access manifest; the bounded secret/path/source-map scan found no flagged material. The packed locale title and README heading use the selected name. `npm publish --dry-run --tag beta --access public` accepted the exact archive. A new disposable published-Harness Web profile installed it and showed the selected title, enabled bundle, and both components running; the server and profile were removed without a provider call. The renamed archive has not yet been published or installed in Desktop.

## CSS ownership fix candidate: `0.1.0-beta.5` — 2026-10-14

The beta.4 client bundle tagged eight injected styles as `@deepseek-ai/dsh-voice-client`, while the installed package id is `@voicemesh/dsh-voice`. Harness removes styles by owning package id during plugin changes. The beta.5 packager remaps the module id and all eight style owners to the installed package id, and rejects an incomplete remap. The fix changes the plugin package only; Composer and Harness source are unchanged.

The candidate archive is `/Users/hgp/DeepSeek/voicemesh-dsh-voice/.release/package-1791964856736/voicemesh-dsh-voice-0.1.0-beta.5.tgz`, SHA-256 `016d323b7a2b8e5495002ea502b544fbba3ae0f8879c4607ccbc5dda23a65b08`. Its public manifest declares beta.5. Composer `0.2.17` built with runtime hash `6d9585f5af628b650f3cb3462612b216c5d639fd57c15069039f2b6b9f896faf`; plugin source check and package client/host builds passed. The pinned Harness host TypeScript build reported 76 diagnostics in test files, but its host bundle completed and supplied the package build inputs.

The exact archive installed in a fresh disposable published-Harness Web profile with the expected voice rows and title. A second fresh profile installed a package produced by syncing this archive into a temporary Git clone; the installed client bytes matched the archive. All eight generated styles are owned by `@voicemesh/dsh-voice`; no old owner remains. No Windows runtime or credentialed voice test was run for this candidate.

### Beta.5 publication

Plugin source commit `acf26df` is tagged `v0.1.0-beta.5`. GitHub workflow run `38533067459` passed, verified the archive checksum, published the release asset, and synced the installable bundle to `main` at `ea3aaeb`. The GitHub asset SHA-256 is `016d323b7a2b8e5495002ea502b544fbba3ae0f8879c4607ccbc5dda23a65b08`. A fresh Web profile installed the GitHub repository URL and received beta.5 with all eight CSS tags owned by `@voicemesh/dsh-voice`.

npm accepted the same archive and published `@voicemesh/dsh-voice@0.1.0-beta.5` with integrity `sha512-lYsR0h7i0UfbpxLSf5a9YGKj8K77FuCcBjnOjCcV/t7nYp4l9J8jc6H3uVL3l/qdwqBKN7Ct4qUe0fmjZZgyeQ==`. The registry `beta` tag points to beta.5; `latest` remains beta.3. A fresh Web profile installed the public npm version and received the bundle declaration and eight correctly owned styles. The user reported separately that the Windows issue was fixed; this release was not independently tested on Windows or with a paid voice provider.

## Blue voice bars: `0.1.0-beta.10` — 2026-10-17

The plugin source uses blue for all five bars in the composer voice control. Composer is clean at `b630ecc8e2b5a40d84a08992c3e3b7b8ecb34554`; the selected clean Harness build checkout is `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`. `npm run check`, staging, and public packaging passed. The packager now removes build provenance comments and the source-map reference from the root client bundle as it already did for the nested client bundle.

The reviewed 23-file archive is `.release/package-1792257241879/voicemesh-dsh-voice-0.1.0-beta.10.tgz`, SHA-256 `671d17636e8c4e7e303f2fa190a644b23a53e4d6037d18acb4ac47e3decb636f`. It contains the README, icon, locale, provenance, licenses, and third-party license texts. A bounded scan found no configured credential markers, absolute build paths, or source-map references. `npm publish --dry-run --tag beta --access public` accepted the exact archive; the registry returned 404 for beta.10 before publication.

The exact archive installed and enabled in the official DeepSeek Harness Desktop app `0.2.1-rc.1`. Its plugin detail showed beta.10, both components running, the settings editor, and the local archive as the source. The composer control visibly rendered all five bars blue. This check used existing local settings without making a provider call; it does not establish a new live voice turn or Web behavior for beta.10.

GitHub release workflow `39052920455` published the beta.10 prerelease asset with the same SHA-256 and synced its bundle to `main`. npm trusted-publisher workflow `39052959249` published beta.10 with integrity `sha512-Pf5YnbfAw4h5cbrer32syYd7gwjANzhPcoI0EtZhKnv7D/SLRRscDQceMShxEkwx7r6VnjmiE42LfOzvrEeSQQ==`; the registry serves that integrity and points both `beta` and `latest` to beta.10. The registry integrity matches the reviewed archive's SHA-512. The official Desktop app then installed `@voicemesh/dsh-voice@0.1.0-beta.10` from the npm registry, enabled it, showed both components running, and rendered the five blue bars. The installed source is the npm package rather than the local test archive.

## Beta.11 transcript persistence candidate — 2026-11-02

The plugin main checkout was fast-forwarded to fix commit `b02293ee211c0dbff64e2224dee192023a18877b` and received the rc.5 build adapter. Composer is clean at `b630ecc8e2b5a40d84a08992c3e3b7b8ecb34554` (`0.2.17`), build hash `37c8c6681163320fe32fec745394dc5e47d367131091f0d005b46eb9e99955c7`; pinned Harness build inputs are `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`, and the runtime target is published Harness `0.2.1-rc.5`. The focused source check, two transcript tests, and the staged client/host type and bundle build passed.

The public archive built from this checkout is `.release/package-1793669362375/voicemesh-dsh-voice-0.1.0-beta.11.tgz`, SHA-256 `78a73bc235a4773723d3ccb9a2cb4b23206d18448e1a1e453802740e3e2ca4ab`. Its root manifest requests public access and omits `private`; root and bundled component manifests all use beta.11. The host peer requires Session `0.2.1-rc.5`. The archive contains no source files or source maps. Its built host module SHA-256 is `0788094bbfe07a4eb377b31048131cd00c8468b90ba777ceb92fbb091ac3b205`.

The owner reported a live test in the DeepSeek Harness Desktop rc.5 profile on the isolated preflight archive `.release/package-1793663627267/voicemesh-dsh-voice-0.1.0-beta.11.tgz`, SHA-256 `cac039d677f8c9419eed96f128770112890197d4d8fbb4be25fe1e38e073368b`: one bubble per utterance, a fresh session reopened with persisted history, and all 161 transcript records carried `ignorable: true`. The final public archive has the same built host and nested client component hashes as that preflight. Its root browser bundle hash differs (`2bce14bbc39cb34a5c4c59a9a83b087aa5d1c56f1ca8c40817234ada8fd03817` in preflight, `1e5d1b823d412ecc173ee67a10174c3f5ae364422849829e26c1f80765e21d50` in the final archive); the observed differences include generated CSS selectors. The final public archive has not been independently reinstalled in Desktop. No provider credential or Composer/Harness source change was used for this build.

**API policy risk:** rc.5 exports `appendPluginRecord`, but its package documentation restricts callers to Harness production code under `packages/experimental/`. The plugin uses that API as an external caller. An older runtime without the export fails at module load, as verified against the pinned a2 Session package; the rc.5 Desktop test confirms runtime behavior, not permission under the published API restriction.

GitHub release run [41560457076](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/41560457076) passed and uploaded the beta.11 archive with SHA-256 `78a73bc235a4773723d3ccb9a2cb4b23206d18448e1a1e453802740e3e2ca4ab`; its Git-install bundle was committed to `main`. npm trusted-publisher run [41560506178](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/41560506178) passed. After npm processing finished, the public registry reported `@voicemesh/dsh-voice@0.1.0-beta.11` with integrity `sha512-ZhVHzW6abVRAn2s2eoR0Drqcg/wcu7lbebxgmQQ7gzW70B40fi+PYX9DjV20YR2YaKTSPQxp8gl/g3SrQ7uP1g==`, published at `2026-11-03T01:35:08.985Z`; both `beta` and `latest` tags point to beta.11.

The downloaded public npm tarball matches the release archive's SHA-256. A fresh disposable Web profile installed beta.11, composed both `voice-host` and `voice-client`, and started on loopback. Its current `/api/...` credential-status and local-model-discovery routes returned 200. The legacy `scripts/check-setup.mjs` probe still uses obsolete direct routes and returned 405; the current routes passed. The disposable server was stopped without changing user profiles or provider credentials.

## 0.1.0-beta.12 candidate

Source commit and tag `v0.1.0-beta.12` are `0525c9a47bac7058290487c259bb2f203715b639`. The fix selects transcript display IDs synchronously before queued writes, merges a new provider item only when its input text strictly extends the preceding input text, and clears the coalescing state at `response.created`. The npm registry returned 404 for beta.12 during candidate preparation.

Composer was built from clean commit `b630ecc8e2b5a40d84a08992c3e3b7b8ecb34554`, version `0.2.17`, and build hash `37c8c6681163320fe32fec745394dc5e47d367131091f0d005b46eb9e99955c7`. The wrapper client and host were packaged using pinned Harness source `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`; runtime installation used published Harness `0.2.1-rc.5`. The build ran with Node `v26.8.2` and pnpm `11.24.0`.

The public archive is `.release/package-1793687821323/voicemesh-dsh-voice-0.1.0-beta.12.tgz`, SHA-256 `422ed0e61c25381d6462153be11917e93c2284993d70a85476daee5f1ac2d023`. Its root manifest names `@voicemesh/dsh-voice@0.1.0-beta.12`, requests public access, and omits `private`. The 23-entry archive scan found no source maps, test directories, environment files, TypeScript build metadata, private-key markers, common API-key patterns, or `/Users/hgp/` paths.

`npm run check`, Composer `pnpm run build`, and the focused staged-host Session transcript test passed; the focused test passed all four cases, including cumulative cross-ID text, independent utterances, same-ID corrections, assistant-response reset, and reset while a write is queued. In a fresh disposable Web profile, installation and server startup passed; the composed config included both voice rows, authenticated HTML loaded the plugin client, and `/api/voice-credentials/status` returned `configured: false`. No credentials or provider calls were used, and the server and disposable profile were removed.

Existing beta.11 rows with separate provider item IDs remain separate when replayed. `ConversationNodeDefinition.match(event)` has no history access for safely merging those stored rows; existing affected sessions need a targeted record repair. The older `scripts/check-setup.mjs` probe still targets obsolete direct routes and returns 405; the current authenticated `/api/...` route was checked directly.

GitHub release run [41591250531](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/41591250531) passed and uploaded the beta.12 archive with SHA-256 `422ed0e61c25381d6462153be11917e93c2284993d70a85476daee5f1ac2d023`; its Git-install bundle was committed to `main`. npm trusted-publisher run [41591294910](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/41591294910) passed. The public registry reports `@voicemesh/dsh-voice@0.1.0-beta.12` with integrity `sha512-cG/MzEzgH9neVRNsDxXLZLNgtzcE3JiJFy2X0UuKuHtPWEy8eA0H4j/8IwEH0n3W0StUlTNWt0oo48FKGH2yJg==`, published at `2026-11-03T06:41:26.955Z`; both `beta` and `latest` tags point to beta.12.

The downloaded npm tarball matches the GitHub asset byte for byte. A fresh disposable Web profile installed that registry package on published Harness rc.5, composed both voice components, and started. Authenticated HTML loaded the plugin client, and `/api/voice-credentials/status` returned `configured: false`; no provider call or credential change was made. The disposable server and profile were removed.

## 0.1.0-beta.13 — DeepSeek pipeline TTS

Plugin source commit and tag `v0.1.0-beta.13` point to `3c6a9abdd25962fec5bf2600c2aa9d1b4493fe84`. The release adds DeepSeek as a selectable Pipeline speech synthesis provider with Stella and Tide voices. STT providers are unchanged. No live DeepSeek API request was made because no `DEEPSEEK_API_KEY` was available.

The package was built from canonical Composer commit `1de259938055274a48240038c420bce04387a19e`, version `0.2.20`, build hash `bb660aed2935e2424a7cf62d552d368ccc30f028b12fe2689d1e47cc2f81ca23`, and clean pinned Harness commit `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`. The archive at `.release/assets/v0.1.0-beta.13/voicemesh-dsh-voice-0.1.0-beta.13.tgz` has SHA-256 `931cf2e9a16ef1ceed5141af8f869deef460b3bd3cae69b530de5f3ffda6db2f`. Its 23-entry scan found no source maps, test directories, source TypeScript, environment files, absolute developer paths, common API-key patterns, or source-map references. The public manifest contains `@voicemesh/dsh-voice@0.1.0-beta.13` and public access metadata.

`npm run check`, the three focused DeepSeek TTS tests, Composer `pnpm run build`, and the public package build passed. The focused cases cover the static voice catalog, request and PCM response handling, invalid voices/content types, and oversized input rejection; no provider call was made. The pinned Harness worktree needed a minimal runtime dependency bootstrap for the wrapper package build. Its separate `build:lib:host` and `build:lib:client` project commands still report unrelated existing diagnostics in Harness tests and generated project wiring; they are not claimed as passing.

In a disposable Web profile running published Harness `0.2.1-rc.5`, both the local candidate archive and the exact public npm package installed and activated. The Settings panel showed version beta.13, both voice components running, Pipeline mode, and DeepSeek in the TTS choices. The public npm tarball downloaded with SHA-256 identical to the GitHub archive. No provider credentials were configured or calls made.

GitHub deployment workflow [47545191038](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/47545191038) succeeded and verified the downloaded release archive and checksum. npm trusted-publisher workflow [47545193593](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/47545193593) succeeded. npm published beta.13 with integrity `sha512-DV3Ny/XoqN4vD6PTVSExGfD4VyVN7uq8otaPDIdDnt425md01E57+Rj9MgDhCgZwDo4rC2WDL/5cGdBwSnjWuA==`; both `beta` and `latest` point to beta.13. The Discover index records the registry publish timestamp.

Desktop installation was not tested: the native app surface reported that macOS was locked and could not be unlocked. The disposable Web server and profiles were stopped and removed.

## 0.1.0-beta.14 — Harness DeepSeek key fallback for TTS

Plugin source tag `v0.1.0-beta.14` points to `5e41a5448dbca0d09ad09bac2aaeda56fd8424b5`. The release uses the configured Harness DeepSeek API-key environment reference for TTS when no dedicated TTS override is saved; a saved dedicated TTS key takes precedence. Account sign-in does not provide an API key. STT is unchanged.

The public archive was built from canonical Composer commit `1de259938055274a48240038c420bce04387a19e` (`0.2.20`, build hash `bb660aed2935e2424a7cf62d552d368ccc30f028b12fe2689d1e47cc2f81ca23`) and clean pinned Harness source `a2e96135c85e4b7ae6fb20175517c8bcb14ee424`; no Composer or Harness source was changed. `.release/assets/v0.1.0-beta.14/voicemesh-dsh-voice-0.1.0-beta.14.tgz` has SHA-256 `16571362248ea979bd16db2e3f602220b4038831bb5e519037118475bb23378c`. The archive has 23 entries, public package metadata, and the beta.14 README. The bounded scan found no source maps, TypeScript/source/test files, environment files, absolute developer paths, source-map references, or common API-key/private-key patterns.

`npm run check`, Composer `pnpm run build`, the wrapper client/host package build, and three focused credential tests passed. The tests cover the configured Harness key reference, dedicated-key override and clearing back to Harness fallback, and boolean-only credential status. No provider API call was made.

In a fresh disposable profile on published Harness `0.2.1-rc.5`, the exact archive installed and the composed Web config included both `voice-host` and `voice-client`. The process had no `DEEPSEEK_API_KEY`, the fresh profile had no dedicated TTS key, and the UI remained at the sign-in/API-key welcome screen. No provider request was made. This verified installation and keyless setup; the plugin details panel did not yield a reliable accessibility snapshot, so the visual editor status is not claimed. The temporary profile and Web server were not used for Desktop testing; Desktop installation is handled separately.

GitHub deployment workflow [47608739518](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/47608739518) succeeded and uploaded the archive and checksum; the release asset digest matches the staged SHA-256. npm trusted-publisher workflow [47608741407](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/47608741407) succeeded. The registry reports `@voicemesh/dsh-voice@0.1.0-beta.14` with integrity `sha512-RvGfMcIJk37bw/BtixmUtxVNiHzMasH4Bh1a7Ve00u0d25UcGbuJd2PDCAEh0yPOcq0pvomiHkRS9eavZ3uMDQ==`, published at `2026-12-06T04:35:11.305Z`; both `beta` and `latest` point to beta.14. The downloaded npm tarball is 2,208,174 bytes and matches the GitHub archive SHA-256 exactly. The Discover index records the registry timestamp.

## 0.1.0-beta.22 — wake, silent drafts, optional CUDA

Source tag `v0.1.0-beta.22` points to `e06235033da5fef532d59249e4c6383d47695144`. The public archive is `.release/assets/v0.1.0-beta.22/voicemesh-dsh-voice-0.1.0-beta.22.tgz`, SHA-256 `fbc39a08e8e1dd6199567c287450297c7ee60ace054482f44b00f8c5b82f94f9`. Composer was clean at `74c96b8ff8fcb2498e0be235f466e429850eee8b` (`0.2.25`, build hash `63effbfff391aa26a4d813ce18e3b811f80cc7bc894a38aa68305445bfa86773`). Composer build, type, and boundary checks, plugin check, client and host compilation, packaging, and focused wake, CUDA selection, pipeline, and speech tests passed. The archive has 26 members, a public manifest, and no source maps, source/test directories, credentials, developer paths, or private keys under the bounded scan.

The Windows Desktop app installed a private beta.22 test archive from the same client and host source before the final release-documentation commit. The native wake worker detected the pack samples. Synthetic microphone audio reached speech recognition and started a coding turn in the installed app. The complete standby-to-wake-to-conversation transition was not observed. CUDA acceleration is expected to work but was not tested on NVIDIA hardware.

## 0.1.0-beta.24 — Gemini Duplex caption and status

Source tag `v0.1.0-beta.24` points to `45129d83bf041a2a7e5dcef533b5671b6202c3e4`. The staged public archive is `.release/assets/v0.1.0-beta.24/voicemesh-dsh-voice-0.1.0-beta.24.tgz`, SHA-256 `08bc0f6bbd798d47b63e19799c0518778dc56fcc0998a8a37ba8049139ad6c40`. Archive verification passed. Its Composer build hash `6189d99689534eb1bdaf36b1517093fb85d32ed968c1f0fdd80e2969e94e4edf` matches the working Desktop `beta.22.test.8` package. The release integration source matches the tested `test.8` integration source; the later TTS streaming experiment is excluded. Nine host and two client focused Duplex tests passed, as did the 207-file source check. The owner confirmed the beeps were gone after restoring `test.8` in Desktop. The beta.24 archive itself has not been installed in Desktop.

## 0.1.0-beta.25 — Duplex handoff and voice picker

Source tag `v0.1.0-beta.25` points to `a661bbf349cecfdfe7e712ae238aff7b4efc3efd`. The staged public archive is `.release/assets/v0.1.0-beta.25/voicemesh-dsh-voice-0.1.0-beta.25.tgz`, SHA-256 `96f5fb707bbeb25b8352e32893b158867962001875fed3d77e36578a8b2ab58b`. Archive verification passed against the tag, checksum, and public manifest. Composer was clean at `58fb90dc5d651bb6124456a65a29ab24a90aab74`; the Harness checkout used for the wrapper build had local changes.

Composer build, type, and boundary checks, the 214-file plugin source check, client and host compilation and bundling, and 31 focused Gemini, picker, configuration, and Duplex tests passed. The new Gemini documentation URL returned HTTP 200 without a redirect and the parser found 30 voices, including Kore. The installed private `beta.25.test.2` archive from the same integration source showed Gemini Live voices, including Umbriel, in the Desktop quick picker. The public beta.25 archive itself has not been installed in Desktop.

GitHub release workflow [52571708659](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/52571708659) uploaded the archive and checksum and synchronized the Git-install bundle to `main`. npm trusted-publisher workflow [52571874809](https://github.com/hopetonp/voicemesh-dsh-voice/actions/runs/52571874809) published beta.25 with provenance. The public registry reports beta.25 at `2026-12-29T17:15:55.300Z`, with both `beta` and `latest` tags pointing to it. Its downloaded archive matches the GitHub release SHA-256 `96f5fb707bbeb25b8352e32893b158867962001875fed3d77e36578a8b2ab58b`. The Discover index uses the registry timestamp.
