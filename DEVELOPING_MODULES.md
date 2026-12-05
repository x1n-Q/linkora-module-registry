# Build a Linkora Extension or Runtime

This guide is the complete path from a new Android repository to a Community
listing in Linkora Marketplace.

Linkora modules are normal Android applications installed separately from
Linkora Core. A module has its own package name, Linux UID, Android sandbox,
permissions, signing key, storage, and release cycle. A module must not require
a Linkora Core source change for every feature or release.

The v2 contract is currently a preview. The discovery and isolated execution
model has passed the Linkora QA proof of concept, but the production SDK is not
frozen. Keep the contract dependency small and expect a migration guide when a
stable SDK is released.

## Choose a module type

Build an **extension** when you are adding an optional Linkora feature. Examples
include Tailscale exposure, server management, monitoring, backups, DNS, panels,
or game management. An extension owns its feature UI and data. It may ask the
Linkora host to broker a capability or resolve a compatible runtime.

Build a **runtime** when you provide an execution environment. Examples include
a language runtime, database runtime, web server, or another provider that
starts and supervises project workloads. A runtime owns the process, its
environment, and usually its persistent project data.

Do not create a runtime for a feature that only needs to call another runtime.
Create an extension and declare the capability it requires. Do not create an
extension that embeds a complete runtime unless the feature genuinely cannot
interoperate with a provider through the broker.

## Start from a template

Use one of the maintained templates:

- [Extension Starter](https://github.com/x1n-Q/linkora-extension-starter)
- [Runtime Starter](https://github.com/x1n-Q/linkora-runtime-starter)

Clone the correct template and create your own repository before changing the
identity values:

```bash
git clone https://github.com/x1n-Q/linkora-extension-starter my-linkora-extension
cd my-linkora-extension
git remote remove origin
git remote add origin https://github.com/YOUR_ACCOUNT/my-linkora-extension.git
```

For a runtime, replace `linkora-extension-starter` with
`linkora-runtime-starter`.

The templates require JDK 17 and Android SDK 37. They target Android 36 and
support Android API 26 and newer. Use the repository's Gradle wrapper rather
than relying on a globally installed Gradle version.

## Change every sample identity

Before implementing a feature, replace all sample values in the copied
repository. A package identity must be stable for the lifetime of the module.

Update all of these values:

1. `namespace` and `applicationId` in `app/build.gradle.kts`.
2. Kotlin package declarations and their source directory paths.
3. The Android service class and application label.
4. The provider ID, display name, version, and capability strings.
5. Manifest metadata and the descriptor returned by the service.
6. The catalog entry's `id`, `packageName`, publisher, source repository, and
   description.
7. The release signing configuration and host-signer pin.

Use an ID under a namespace you control. For example:

```text
io.example.linkora.extension.minecraft
io.example.linkora.runtime.openjdk
```

Never reuse another developer's package name, provider ID, signing identity,
or capability as your own.

## Understand discovery

Linkora discovers modules through separate Android intent actions:

```text
top.linkora.extension.v2.BIND
top.linkora.runtime.v2.BIND
```

The service must be exported so Linkora can bind to it. The host uses intent
visibility and explicit components; it does not use a compiled package
allowlist. Static manifest metadata provides a fast list. The bound service's
descriptor and protocol handshake are authoritative. If the manifest and the
descriptor disagree, Linkora rejects the module.

Your service manifest needs metadata equivalent to this extension example:

```xml
<service
    android:name=".MyExtensionService"
    android:enabled="true"
    android:exported="true">
    <intent-filter>
        <action android:name="top.linkora.extension.v2.BIND" />
    </intent-filter>
    <meta-data android:name="top.linkora.provider.ID"
        android:value="io.example.linkora.extension.minecraft" />
    <meta-data android:name="top.linkora.provider.NAME"
        android:value="Minecraft Manager" />
    <meta-data android:name="top.linkora.provider.VERSION"
        android:value="1.0.0" />
    <meta-data android:name="top.linkora.provider.PROTOCOL_MIN"
        android:value="2" />
    <meta-data android:name="top.linkora.provider.PROTOCOL_MAX"
        android:value="2" />
    <meta-data android:name="top.linkora.provider.PROVIDES"
        android:value="io.example.minecraft.manage.v1" />
    <meta-data android:name="top.linkora.provider.REQUIRES"
        android:value="runtime.java.execute.v1" />
</service>
```

Use the runtime discovery action and runtime service contract for a runtime.
Do not combine runtime and extension actions in one service.

## Capabilities and dependencies

Capabilities are opaque strings. Linkora does not maintain a language or
feature enum. Use a stable, namespaced ID and include a protocol version when
the wire behavior needs compatibility control:

```text
io.example.minecraft.manage.v1
runtime.java.execute.v1
tailscale.http.expose
```

Declare capabilities that the module provides and capabilities that it
requires. A requirement is satisfied by an approved compatible provider, not
by a hardcoded package name.

For example, an extension can require `runtime.java.execute.v1` and let the
user choose any approved Java runtime that provides it. Only require an exact
runtime ID when the feature genuinely depends on that implementation.

The current starter uses `sample.http.execute` for its demonstration. Replace
that sample value before publishing. The real capability must appear exactly
the same in the manifest, descriptor, catalog entry, request validation, and
tests. A spelling change creates a different capability.

Avoid broad or ambiguous requirements. Missing dependencies should produce a
clear choose or install action in Marketplace; they should never imply that
Linkora Core must be updated.

## Implement an extension

The extension starter exposes `ILinkoraExtension` through a bound Android
service. Its preview methods are:

```text
protocolVersion()
descriptor()
createRuntimeRequest(request)
acceptRuntimeResult(result)
```

The normal flow is:

1. Linkora binds to the extension only after discovery and user approval.
2. Linkora checks the protocol version and reads `descriptor()`.
3. Linkora resolves the extension's required capabilities.
4. Linkora calls `createRuntimeRequest()` with a bounded wire request.
5. Linkora sends that request to the selected runtime.
6. Linkora passes the runtime result to `acceptRuntimeResult()`.
7. The extension returns a bounded result and renders its own UI or updates its
   own state.

The extension must not bind directly to a guessed runtime package. The host
broker owns provider selection, grants, audit events, and revocation.

Full feature UI belongs in the extension APK. Linkora may launch an explicit
activity declared by the extension, or render a bounded settings schema when a
future host contract supports it. Do not load third-party Compose, DEX, native
libraries, or arbitrary UI code into the Linkora process.

For a user-facing activity, use an explicit component and keep the extension's
own navigation and state inside the extension. Request only the Android
permissions the feature actually needs.

## Implement a runtime

The runtime starter exposes `ILinkoraRuntime` through a bound Android service:

```text
protocolVersion()
descriptor()
execute(request)
status(sessionId)
stop(sessionId)
```

The expected flow is:

1. Linkora discovers the runtime without starting it.
2. The user approves the runtime and any requested Android permissions.
3. Linkora binds explicitly and validates the descriptor and protocol range.
4. Linkora creates a bounded execution request for a selected project.
5. The runtime validates the request, opens approved storage, and creates a
   session.
6. The runtime starts and supervises the workload under its own UID.
7. The runtime returns a bounded session result, status, and stop response.

Keep canonical runtime data in runtime-private storage when the runtime owns
the project. Provide explicit import, export, backup, and delete behavior. If
the user selects a document tree or core-owned snapshot, operate through the
approved file handle or bounded stream; do not assume that a path visible to
Core is readable by the runtime UID.

Native executables must be embedded in the installed runtime APK. Do not
download an arbitrary executable into writable app storage and execute it.
Android 10 and newer restrict execution from writable app home directories.

Local ports are not security boundaries. Bind deliberately, authenticate local
control APIs, limit output, and do not expose a database or admin endpoint
without credentials. For long-running workloads, use a user-started visible
foreground service, durable state, restart backoff, and crash-consistent
sessions. Android and device manufacturers can still stop the process, so do
not promise guaranteed always-on hosting.

## IPC and wire format

The starter's contract module contains the preview AIDL and `LinkoraWire`.
Messages use the bounded header:

```text
linkora-module/1
key=value
```

The helper escapes backslashes, newlines, and equals signs. Use it instead of
building unescaped strings. The preview limit is 32 KiB per payload. Keep
Binder calls small even below that limit. Large files, archives, logs, and
query results require a future bounded stream or file-descriptor API; do not
put them into one Binder transaction.

Validate every field, reject unknown or malformed session IDs, cap user input,
apply timeouts, and handle Binder death. Never trust a project path supplied by
the other package. Use allowlisted operations and reject path traversal.

## Verify the Linkora caller

Every exported service must validate the caller on every AIDL transaction.
The starter's `LinkoraHostVerifier` demonstrates the minimum checks:

- reject calls from the provider's own UID;
- resolve the calling UID to package names;
- accept debug host packages only in a debuggable build;
- require a pinned Linkora host signing certificate in release builds;
- compare normalized lowercase SHA-256 certificate digests;
- fail closed when the pin is missing, malformed, or mismatched.

The pin is the Linkora host certificate, not your module's certificate. Obtain
the digest from the Linkora build that will call your release. A debug pin may
be different from the production release pin, and a production signing-key
rotation requires a new module release or a compatible pin set.

Do not rely on a signature-level Android permission as the only interoperability
gate. Community modules have independent signing identities. Use caller UID,
package identity, signer pinning, protocol checks, user grants, and bounded
capabilities together.

## Add your logo and Marketplace metadata

Copy [`catalog-entry.example.json`](catalog-entry.example.json) into
`community/extensions/` or `community/runtimes/`. The complete shape is:

```json
{
  "id": "io.example.linkora.extension.minecraft",
  "name": "Minecraft Manager",
  "type": "extension",
  "packageName": "io.example.linkora.extension.minecraft",
  "openAction": "io.example.linkora.extension.minecraft.OPEN",
  "iconUrl": "https://raw.githubusercontent.com/YOUR_ACCOUNT/YOUR_REPOSITORY/main/app/src/main/res/drawable/linkora_icon.png",
  "publisher": "Example Developer",
  "trust": "community",
  "version": "1.0.0",
  "versionCode": 1,
  "contractVersion": 2,
  "minSdk": 26,
  "architectures": ["arm64-v8a"],
  "capabilities": ["io.example.minecraft.manage.v1"],
  "dependencies": ["runtime.java.execute.v1"],
  "summary": "Manage Minecraft projects on Linkora",
  "description": "A longer explanation of the feature, permissions, storage, and dependencies.",
  "featured": false,
  "published": false,
  "source": {
    "repository": "https://github.com/YOUR_ACCOUNT/YOUR_REPOSITORY",
    "license": "MIT"
  },
  "contributors": [
    {
      "id": "example-developer",
      "name": "Example Developer",
      "profileUrl": "https://github.com/example-developer"
    }
  ]
}
```

Field rules:

- `id` is a stable lowercase module ID and must not be reused.
- `type` is exactly `extension` or `runtime`.
- `packageName` is required for a published APK and must match the APK.
- `openAction` is optional and should identify an explicit extension UI entry
  point. Do not use an implicit or broad intent.
- `iconUrl` is optional, but when present it must be HTTPS, stable, and no
  longer than 2048 characters. Use a square PNG, JPEG, or WebP logo. Keep it
  under 1 MiB; Marketplace falls back to a standard icon if it cannot load the
  image.
- `versionCode` must increase for every Android update. Keep the same signing
  key and package name across updates.
- `contractVersion` is the Linkora provider protocol, not the Android version.
- `architectures` must list every ABI actually included in the APK.
- `capabilities` and `dependencies` must match the provider's behavior.
- `contributors` may list up to 32 people. Use stable IDs and profile links so
  Marketplace can credit the people who built the module.
- Keep `trust` as `community`. The registry assigns trust from the directory
  and never turns a submitted module into Official or Verified automatically.

## Build and test locally

Run the template tests and build before publishing:

```bash
./gradlew :contract:testDebugUnitTest :app:lintDebug :app:assembleDebug
```

Install the debug APK on a test device:

```bash
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell monkey -p YOUR_APPLICATION_ID \
  -c android.intent.category.LAUNCHER 1
```

Then verify all of the following in Linkora:

1. The module appears under Marketplace and Installed after discovery.
2. The service is discovered through the correct v2 intent action.
3. Static manifest metadata and `descriptor()` are identical.
4. The protocol range is accepted or rejected cleanly.
5. Every declared capability is present and every required capability resolves.
6. A user approval is required before the feature is enabled.
7. The extension UI opens from its explicit action, if one exists.
8. Runtime execution starts, reports status, serves only the selected project,
   and stops cleanly.
9. Invalid callers, malformed payloads, oversized payloads, and unknown session
   IDs fail without crashing the provider.
10. Reinstall, process death, Binder death, update, and revocation leave data in
    the documented state.

For a release-like test, put the host signer digest in
`linkora_host_signer_sha256`, install the signed release APK, and repeat the
same calls. Do not treat a debug allowlist test as proof that release caller
verification works.

## Create a signed release

Keep the keystore and passwords outside Git. Configure a release signing key,
then build the release artifact:

```bash
./gradlew :contract:testDebugUnitTest :app:lintDebug :app:assembleRelease
```

Verify the APK and record both hashes:

```bash
apksigner verify --print-certs app/build/outputs/apk/release/app-release.apk
sha256sum app/build/outputs/apk/release/app-release.apk
```

The catalog needs:

- the exact HTTPS APK URL;
- APK byte size;
- lowercase APK SHA-256 in `distribution.sha256`;
- lowercase signing certificate SHA-256 in `distribution.signerSha256`;
- Android `packageName`;
- matching `version` and `versionCode`;
- ABI and minimum SDK information;
- all requested Android permissions and Linkora capabilities documented in the
  description.

If the build produces an unsigned APK, sign and align it with the Android SDK
build tools before calculating the final hash. Calculate the hash after the
final signing step. Every update must be signed by the same Android identity or
Android will treat it as a different application.

Publish the source and release APK from a repository you control. Do not put
private keys, signing passwords, host tokens, or catalog signing keys in the
source repository.

## Submit to the registry

From a clone of this registry:

```bash
mkdir -p community/extensions
cp catalog-entry.example.json community/extensions/my-module.json
```

Use `community/runtimes/` for a runtime. Fill in every field and set:

```json
"trust": "community",
"published": true
```

Use `published: false` when you want a source-only listing before an APK is
ready. It can be visible in Marketplace, but Linkora cannot install it from the
app until `distribution`, package identity, and hashes are present.

Validate and generate a local catalog:

```bash
node scripts/build-catalog.mjs --output /tmp/catalog-v1.json
```

Review the generated entry and confirm that the manifest's capability names,
version, package name, signer hash, APK hash, icon URL, contributors, and source
repository are correct. Then commit the manifest on a branch and open a pull
request against `main`.

The pull request workflow validates the manifest. After the pull request is
approved and merged, the registry workflow regenerates
`catalog/catalog-v1.json`. Linkora Marketplace fetches the generated Community
catalog on refresh; no Linkora Mobile code change or app release is required.

Marketplace still labels the module Community and shows the user its Android
permissions, requested capabilities, dependencies, publisher, source, and
contributors. Registry admission is not a security audit and does not grant
the module access automatically.

## Versioning and updates

Treat these as separate values:

- Android `versionCode`: monotonically increasing install/update number.
- Android `versionName`: human-readable module release.
- Linkora `contractVersion`: provider protocol compatibility.
- Capability versions: compatibility of one provided or required feature.

An update must preserve the package name and signing identity. Revalidate
capabilities, permissions, signer evidence, and user approval when the update
changes them. A Linkora Core update must not silently expand an existing grant.

## Troubleshooting

**The module is not in Marketplace.** Check that the manifest is under the
correct `community/` directory, the pull request was merged, the generated
catalog changed, and Marketplace was refreshed. The app reads the generated
catalog, not an arbitrary source JSON file.

**The module appears but cannot be installed.** A source-only entry has
`published: false`. For an installable entry, check the HTTPS APK URL, package
name, version code, APK SHA-256, signer SHA-256, and distribution size.

**The module is installed but not discovered.** Confirm the package is enabled,
the user activation path was opened at least once on devices that keep new APKs
stopped, the service is exported, and the exact v2 discovery action is present.

**The host rejects every call.** Check the release host certificate digest,
lowercase formatting, resource name, and that the installed Linkora build is
the one whose certificate was pinned. Release builds fail closed when the pin
is missing or wrong.

**The extension says its dependency is missing.** Confirm the required
capability exactly matches a compatible installed provider. Capability IDs are
case-sensitive contract data, not display labels.

**The logo is missing.** Confirm `iconUrl` is HTTPS, stable, points directly to
a supported image, is under 1 MiB, and is no longer than 2048 characters.
Marketplace will use a fallback icon when the download or image decode fails.

**The runtime works once and then disappears.** A bound service is not an
always-on process. Add a user-started foreground-service design for persistent
workloads, persist crash-consistent state, handle Binder death, and test the
device's background restrictions.

## Safety checklist before opening the PR

- [ ] Package name and provider ID are unique and controlled by you.
- [ ] Manifest metadata and the runtime/extension descriptor match.
- [ ] Every Binder call verifies UID, caller package, and the pinned host signer.
- [ ] Payloads, paths, logs, ports, and query results are bounded and validated.
- [ ] Android permissions are minimal and documented.
- [ ] Runtime data ownership, export, backup, and uninstall behavior are clear.
- [ ] Extension UI stays inside the extension APK.
- [ ] No community executable or DEX is loaded into Linkora Core.
- [ ] Debug and release builds were tested separately.
- [ ] APK signature, SHA-256, version code, and ABI metadata were checked.
- [ ] Icon and contributor metadata are correct.
- [ ] The local catalog generator passes before the pull request is opened.

