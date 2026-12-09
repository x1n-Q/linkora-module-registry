import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = path.resolve(new URL("..", import.meta.url).pathname);
const outputIndex = process.argv.indexOf("--output");
const output = outputIndex >= 0 && process.argv[outputIndex + 1]
  ? path.resolve(process.argv[outputIndex + 1])
  : path.join(root, "catalog", "catalog-v1.json");

const idPattern = /^[a-z][a-z0-9]*(?:[.-][a-z0-9]+)+$/;
const sha256Pattern = /^[a-f0-9]{64}$/;
const modules = [];

const buckets = [
  { directory: "official/extensions", trust: "official" },
  { directory: "official/runtimes", trust: "official" },
  { directory: "community/extensions", trust: "community" },
  { directory: "community/runtimes", trust: "community" },
];

for (const { directory, trust } of buckets) {
  const absoluteDirectory = path.join(root, directory);
  if (!fs.existsSync(absoluteDirectory)) continue;
  for (const file of fs.readdirSync(absoluteDirectory).filter((name) => name.endsWith(".json"))) {
    const manifest = JSON.parse(fs.readFileSync(path.join(absoluteDirectory, file), "utf8"));
    validate(manifest, path.join(directory, file));
    // Trust is assigned by registry location, never by a submitted manifest.
    modules.push({ ...manifest, trust });
  }
}

modules.sort((left, right) => {
  if (left.trust !== right.trust) return left.trust === "official" ? -1 : 1;
  return left.id.localeCompare(right.id);
});
const sourceDate = Number(process.env.SOURCE_DATE_EPOCH);
const generatedAt = Number.isFinite(sourceDate) && sourceDate > 0
  ? new Date(sourceDate * 1000).toISOString()
  : new Date().toISOString();
const catalog = { schemaVersion: 1, generatedAt, modules };

fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, `${JSON.stringify(catalog, null, 2)}\n`);

function validate(module, filename) {
  const required = [
    "id", "name", "type", "publisher", "version", "versionCode", "contractVersion",
    "minSdk", "architectures", "capabilities", "summary", "description", "source",
  ];
  for (const field of required) {
    if (module[field] === undefined || module[field] === null || module[field] === "") {
      throw new Error(`${filename}: missing ${field}`);
    }
  }
  if (!idPattern.test(module.id)) throw new Error(`${filename}: invalid id`);
  if (!["runtime", "extension"].includes(module.type)) throw new Error(`${filename}: invalid type`);
  if (!Number.isInteger(module.versionCode) || module.versionCode < 1) {
    throw new Error(`${filename}: invalid versionCode`);
  }
  if (!Number.isInteger(module.contractVersion) || module.contractVersion < 1) {
    throw new Error(`${filename}: invalid contractVersion`);
  }
  if (!Array.isArray(module.architectures) || module.architectures.length === 0) {
    throw new Error(`${filename}: architectures must not be empty`);
  }
  if (!Array.isArray(module.capabilities) || module.capabilities.length === 0) {
    throw new Error(`${filename}: capabilities must not be empty`);
  }
  if (!/^https:\/\//.test(module.source.repository)) {
    throw new Error(`${filename}: source.repository must use HTTPS`);
  }
  if (module.iconUrl !== undefined) {
    if (typeof module.iconUrl !== "string" || module.iconUrl.length > 2048 ||
        !/^https:\/\//.test(module.iconUrl)) {
      throw new Error(`${filename}: iconUrl must be an HTTPS URL no longer than 2048 characters`);
    }
  }
  if (module.contributors !== undefined) {
    if (!Array.isArray(module.contributors) || module.contributors.length > 32) {
      throw new Error(`${filename}: contributors must be an array with at most 32 entries`);
    }
    for (const contributor of module.contributors) {
      if (!contributor || typeof contributor.id !== "string" || !contributor.id.trim() ||
          typeof contributor.name !== "string" || !contributor.name.trim()) {
        throw new Error(`${filename}: contributors need id and name`);
      }
      if (contributor.profileUrl !== undefined &&
          (typeof contributor.profileUrl !== "string" || !/^https:\/\//.test(contributor.profileUrl))) {
        throw new Error(`${filename}: contributor profileUrl must use HTTPS`);
      }
    }
  }
  if (module.published) {
    if (typeof module.packageName !== "string" || !module.packageName.trim()) {
      throw new Error(`${filename}: published modules need packageName`);
    }
    if (!module.distribution) throw new Error(`${filename}: published modules need distribution`);
    if (!/^https:\/\//.test(module.distribution.url)) {
      throw new Error(`${filename}: distribution.url must use HTTPS`);
    }
    if (!sha256Pattern.test(module.distribution.sha256) ||
        !sha256Pattern.test(module.distribution.signerSha256)) {
      throw new Error(`${filename}: distribution hashes must be lowercase SHA-256`);
    }
  }
}
