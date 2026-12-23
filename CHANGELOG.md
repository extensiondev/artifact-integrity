# Changelog

## 0.6.2

- A bearer token goes only to `https://registry.extension.land` or an HTTPS
  localhost. To send it to another base URL for one run, pass
  `--trust-base-url` (or `trustBaseUrl: true` in the API).
- A request that carries a token no longer follows a redirect; the answer
  names where the registry tried to send it.

## 0.6.1

Maintenance release. No API change.

- The README badges use a light label and a dark value, the extension.dev
  black and white brand.
- The security contact is hello@extension.dev.
- vite, vitest, postcss and the eslint helpers are patched past their
  advisories, minimatch moves to the 11.0.1 line, and every pnpm override
  lives in `package.json`, where pnpm 10.19 reads it.

## 0.6.0

Upload receipt release: a report can now say that integrity was proven at
upload time, and the reader accepts both report shapes.

### Added

- **`verifyUploadReceipt`** compares the receipt a registry returned for an
  upload (a `sha256`, an `etag-md5` or an `etag-sha256`) with the local
  record of the bytes that were sent, and answers a `ReceiptVerification`
  naming the receipt kind and whether it matched. A build lane proves
  integrity with it and never downloads its own artifacts back.
- **`readIntegrityReport`** reads a stored `artifact-integrity/<browser>.json`
  of either shape: the new upload-receipt report (`verification:
  "upload-receipt"`, per-artifact receipts, `checkedAt`, `runId`) or the
  older download report, and answers `null` for anything else.
- Types `IntegrityVerification`, `ReceiptKind`, `UploadRecord`,
  `UploadReceipt`, `ReceiptVerification`, `IntegrityReportArtifact` and
  `IntegrityReport` are exported.

### Changed

- `adm-zip` moves to 0.6.1, past the high advisory that kept the audit red.

## 0.5.2

Report honesty release: the artifact manifest fetch can no longer fail
silently, and the documented URLs now match the ones the code builds. The
package also moves to Apache-2.0.

### Added

- **A failed artifact manifest fetch is now a reported check.** The fetch
  used to swallow every rejection, so the report listed `urls.manifest` as
  if it had been consulted while the highest-priority registry-declared
  digest source vanished without a trace. Every run now emits a
  `download-manifest` check: `warn` level, so `requireDigest` semantics and
  the gate verdict are unchanged, with the fetch error in `detail` and a
  note that digest resolution fell back to a weaker source.
- Documented `EXTENSIONDEV_ARTIFACTS_BASE_URL`, which the CLI has honored
  as the `--base-url` fallback all along.

### Changed

- **License: MIT is now Apache-2.0.** Everything published up to and
  including 0.5.1 was released under MIT and stays MIT forever; you keep
  those rights on those versions. From 0.5.2 forward the license is
  Apache-2.0, which adds an express patent grant. Installing this package
  and using it to verify artifacts is unaffected.

### Fixed

- **A 401 no longer reads as a missing artifact.** The `download-package`
  remediation said "Ensure the build artifact exists and the URL is correct",
  which sends the reader to look for a file that is usually there. The
  registry answers `401` for a project it holds no public declaration for and
  for a path whose first segment is a name the platform reserves, in both
  cases before it decides anything about the bytes. The remediation now names
  the refusal first and keeps the missing-artifact advice for every other
  failure. `detail` already carried `HTTP 401 Unauthorized`, so nothing new is
  reported; only the sentence changed.
- **README example URLs now match the code.** The report example pointed at
  `artifacts.extension.land`, a host this package does not control, and
  omitted the `/builds/` path segment the runner emits. Every documented URL
  now uses the real default base `https://registry.extension.land` and the
  `{owner}/{repo}/builds/{sha}/{browser}.zip` shape.

## 0.5.1

Registry catch-up release: publishes the 0.5.0 security-hardening work to npm,
which was tagged but never reached the registry. No code changes since 0.5.0.

## 0.5.0

Security-hardening and presentation pass to bring the package in line with the
rest of the extension.dev open source stack.

Security and trust model:

- The archive is now inspected entirely in memory. It is no longer extracted
  to disk, which removes the zip-slip path traversal, malicious-symlink, and
  zip-bomb disk-exhaustion surface that came with extraction (and the temp-dir
  leak). The manifest check is now stricter too: it must parse as JSON and
  declare `manifest_version` 2 or 3.
- Content integrity can fail closed. A provided-but-malformed `expectedSha256`
  is a hard error instead of a silent fallback to a registry-declared digest,
  and the new `requireDigest` option fails the check when no digest can be
  resolved from any source.
- Downloads are size-capped (default 256 MiB) so a hostile origin cannot
  exhaust the runner, and the bearer token is sent only over HTTPS.
- The `browser` value is validated against the supported set and encoded
  before it reaches a URL, and the gate result is defined by severity so a
  `warn` check can never silently become a hard failure.
- CI now blocks on high and critical dependency advisories, and the repository
  ships a `SECURITY.md`.

Presentation and plumbing:

- Source files now carry the shared ANSI wordmark banner and MIT attribution
  header, matching the sibling packages.
- README rebuilt around a hero, a plain-English "why a release gate" section,
  and the stack cross-links, with the internal build notes moved out.
- Release workflow now gates on a `## <version>` CHANGELOG section, extracts it
  into an annotated tag, and cuts a matching GitHub release.
- LICENSE and README attribution aligned to "Cezar Augusto and the
  extension.dev collaborators".
- Security and dependency hardening: `adm-zip` moved to `^0.6.0` (fixes the
  crafted-zip memory allocation advisory), the dev toolchain (eslint, vitest,
  rslib, typescript-eslint) bumped to current majors, the unused `np` release
  helper dropped, and patched transitive versions pinned. `pnpm audit` is now
  clean.
- Build split into a dedicated `tsconfig.build.json` so declaration output
  stays free of test and config files under the newer toolchain.

## 0.4.0

Version reconciliation release. npm had drifted ahead of this repository
(an out-of-band 0.2.0, plus a 0.3.0-0.3.53 publish/unpublish series whose
version numbers npm permanently reserves), so this release jumps past the
burned range and realigns npm latest with the repository.

- MIT license (package.json, LICENSE, README).
- Fix lint error in bin/runner.cjs that kept CI red since April.
- DevRel pass: audience-led description, keywords, README hero, and the
  extension.dev open source stack cross-links.

## 0.1.1

- Honor `EXTENSION_DEV_TOKEN` for token-gated registry reads.
- Bump node engines to `>=20.18`.

## 0.1.0

Initial release.

- `runArtifacts()` library API and `extension-artifact-integrity` CLI:
  download a browser extension artifact and its metadata, validate zip
  structure and manifest presence, and emit a deterministic JSON report for
  CI gating (exit 0 on pass, 1 on failure).
