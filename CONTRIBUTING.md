# Submit a Community Module

The starter repositories are development templates. Submit the listing to
this registry so Linkora Marketplace can update independently from the host
application.

For the full implementation guide, see
[DEVELOPING_MODULES.md](DEVELOPING_MODULES.md). It covers the extension and
runtime service boundaries, capability negotiation, storage, security,
release signing, icon metadata, testing, and troubleshooting.

1. Publish your source repository and a reproducible Android build workflow.
2. Copy `catalog-entry.example.json` into `community/extensions/` or
   `community/runtimes/` and replace every sample identity.
3. Keep `trust` as `community`; the registry overwrites it during generation.
4. Set `published` to `false` until a release APK and both SHA-256 values are
   available. A source-only listing can still appear in Marketplace.
5. Open a pull request. Automation validates the manifest and Linkora decides
   whether to merge it.

After merge, the generated catalog is committed automatically. Linkora
Marketplace fetches it on refresh and displays the module under Community.
The app still shows a warning and does not grant capabilities automatically.

### Module icon

Add an optional `iconUrl` to the manifest when the module has its own logo:

```json
"iconUrl": "https://raw.githubusercontent.com/YOUR_ACCOUNT/YOUR_REPOSITORY/main/app/src/main/res/drawable/linkora_icon.png"
```

Use a stable HTTPS URL for a square PNG, JPEG, or WebP image. The Marketplace
limits downloaded icons to 1 MiB and uses the standard runtime or extension
icon if the image cannot be loaded.
