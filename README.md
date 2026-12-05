# Linkora Module Registry

The public catalog for independently maintained Linkora runtimes and
extensions. Linkora Marketplace reads the generated Community catalog from
this repository, so a new listing does not require a Linkora Mobile release.

## How approval works

1. Publish the runtime or extension from a repository you control.
2. Add one manifest under `community/runtimes/` or `community/extensions/`.
3. Open a pull request against this repository.
4. Linkora automation validates the manifest and generates the catalog after
   the pull request is approved and merged.
5. Linkora Marketplace shows the module as **Community**. It remains visibly
   unverified and is never labeled Official or Verified automatically.

The manifest's `published` field is `false` until a release APK, SHA-256,
publisher signing certificate, and Android `packageName` have been provided.
Published entries may also declare an `openAction` so Linkora can launch the
extension's own UI without hardcoding its package into Core. Source-only
listings are discoverable in Marketplace but cannot be installed from the app.
Listings may also declare an optional `iconUrl` pointing to a square PNG, JPEG,
or WebP logo hosted over HTTPS. Linkora caches the image and falls back to a
type icon if the URL is unavailable. Keep the image small and serve it from a
stable URL in the module's source repository.

Approval means catalog admission, not a security audit. Linkora still warns
users before enabling Community modules and keeps the module's Android UID and
requested capabilities visible.

## Current community listing

- [Linkora Tailscale Extension](community/extensions/tailscale.json), developed
  by Hot0ri from [Hot0ri/linkora-tailscale-extension](https://github.com/Hot0ri/linkora-tailscale-extension).

The extension is published as a Community listing with a pinned v0.2.1 APK.
Linkora still labels it Community and asks the user to review its permissions
and requested capabilities before installation or use.

## Registry files

- `community/` contains approved Community manifests.
- `catalog/catalog-v1.json` is generated for the Marketplace client.
- `scripts/build-catalog.mjs` validates manifests and regenerates the catalog.
- `.github/workflows/catalog.yml` runs validation for pull requests and updates
  the generated catalog after a merge to `main`.

The catalog is metadata only. It does not grant a module access to Linkora
projects, credentials, or runtime processes.

## Build your own module

Read [Build a Linkora Extension or Runtime](DEVELOPING_MODULES.md) for the
complete development path, including the Android service contracts, capability
declarations, host-signer verification, icons, release hashes, testing, and
Marketplace submission.

Start from the maintained [Extension Starter](https://github.com/x1n-Q/linkora-extension-starter)
or [Runtime Starter](https://github.com/x1n-Q/linkora-runtime-starter), then
submit only the catalog manifest to this repository.
