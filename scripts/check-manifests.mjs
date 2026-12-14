#!/usr/bin/env node
// Checks that every plugin's manifests agree across Agent Plugins (root
// plugin.json + mcp.json), Claude Code (.claude-plugin/plugin.json + .mcp.json)
// and Codex (.codex-plugin/plugin.json), that an MCP Registry server.json, when
// present, matches them, and that both marketplaces list exactly the plugins
// in ./plugins. No dependencies; run with `node`.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const PLUGIN_SCHEMA = 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json';
const MCP_SCHEMA = 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json';
const SERVER_SCHEMA = 'https://static.modelcontextprotocol.io/schemas/2025-12-11/server.schema.json';
// Namespace verified for the MCP Registry through a DNS TXT record on actionaly.com.
const REGISTRY_NAMESPACE = 'com.actionaly';
const SERVER_NAME_RE = /^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/;
const PORTABLE_KEYS = new Set([
  '$schema', 'name', 'version', 'description', 'author', 'homepage',
  'repository', 'license', 'keywords', 'extensions',
]);
const NAME_RE = /^(?!.*(?:--|\.\.))[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/;
const RESERVED_PREFIX = /^(claude-|anthropic-|anthropics-|cc-plugin-)/;
// Dev-only endpoints and identifiers that must never ship in this repo.
const FORBIDDEN = [
  [/ngrok/i, 'ngrok tunnel URL'],
  [/localhost|127\.0\.0\.1/i, 'local endpoint'],
  [/api\.qa\.actionaly\.com/i, 'QA endpoint'],
  [/\b[0-9a-f]{24}\b/, 'Mongo ObjectId'],
];

const errors = [];
const fail = (msg) => errors.push(msg);
const readJson = (path) => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    fail(`${relative(ROOT, path)}: ${e.code === 'ENOENT' ? 'missing' : e.message}`);
    return null;
  }
};
// MCP Registry server.json: must stay in sync with the plugin manifests and
// within the registry's limits (https://registry.modelcontextprotocol.io/).
function checkServerJson(server, portable, portableServers, at) {
  const file = at('server.json');
  if (server.$schema !== SERVER_SCHEMA) fail(`${file}: $schema must be ${SERVER_SCHEMA}`);
  const name = server.name ?? '';
  if (!SERVER_NAME_RE.test(name) || name.length < 3 || name.length > 200) fail(`${file}: invalid name "${name}"`);
  if (name.split('/')[0] !== REGISTRY_NAMESPACE) fail(`${file}: name must be in the ${REGISTRY_NAMESPACE} namespace`);
  if (server.version !== portable.version) fail(`${file}: version "${server.version}" != plugin.json "${portable.version}"`);
  if (server.description !== portable.description) fail(`${file}: description differs from plugin.json`);
  if (!server.description || server.description.length > 100) fail(`${file}: description must be 1 to 100 characters`);
  if (server.title !== undefined && (!server.title || server.title.length > 100)) fail(`${file}: title must be 1 to 100 characters`);
  if (server.websiteUrl !== portable.homepage) fail(`${file}: websiteUrl differs from plugin.json homepage`);
  if (server.repository?.url !== portable.repository || !server.repository?.source) {
    fail(`${file}: repository.url must be plugin.json repository, with a source`);
  }
  if (server.packages) fail(`${file}: packages is not expected; the plugin only ships a remote server`);

  const remoteUrls = (server.remotes ?? []).map((r) => {
    if (r.type !== 'streamable-http') fail(`${file}: remote type must be "streamable-http"`);
    if (!/^https:\/\/\S+$/.test(r.url ?? '')) fail(`${file}: remote url must be https`);
    return r.url;
  }).sort();
  const pluginUrls = Object.values(portableServers).map((s) => s.url).sort();
  if (!remoteUrls.length || JSON.stringify(remoteUrls) !== JSON.stringify(pluginUrls)) {
    fail(`${file}: remotes must list exactly the mcp.json server URLs`);
  }

  // Icons served from this repo's main branch must exist in the checkout.
  const rawPrefix = `${portable.repository.replace('https://github.com/', 'https://raw.githubusercontent.com/')}/main/`;
  for (const icon of server.icons ?? []) {
    if (!/^https:\/\//.test(icon.src ?? '') || icon.src.length > 255) fail(`${file}: icon src must be an https URL of at most 255 characters`);
    else if (icon.src.startsWith(rawPrefix) && !existsSync(join(ROOT, icon.src.slice(rawPrefix.length)))) {
      fail(`${file}: icon ${icon.src} has no matching file in the repo`);
    }
  }

  const size = Buffer.byteLength(JSON.stringify(server));
  if (size > 4096) fail(`${file}: ${size} bytes, the registry accepts at most 4096`);
}

const walk = (dir) => readdirSync(dir).flatMap((f) => {
  if (f === '.git' || f === 'node_modules' || f === '.claude') return [];
  const p = join(dir, f);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

const pluginsDir = join(ROOT, 'plugins');
const plugins = readdirSync(pluginsDir)
  .filter((d) => !d.startsWith('.') && statSync(join(pluginsDir, d)).isDirectory())
  .sort();

for (const name of plugins) {
  const dir = join(pluginsDir, name);
  const at = (p) => `plugins/${name}/${p}`;
  const portable = readJson(join(dir, 'plugin.json'));
  const claude = readJson(join(dir, '.claude-plugin/plugin.json'));
  const codexPath = join(dir, '.codex-plugin/plugin.json');
  const codex = existsSync(codexPath) ? readJson(codexPath) : null;
  const mcp = readJson(join(dir, 'mcp.json'));
  const dotMcp = readJson(join(dir, '.mcp.json'));
  if (!portable || !claude || !mcp || !dotMcp) continue;

  if (!NAME_RE.test(name) || name.length > 64) fail(`${name}: invalid Agent Plugins name`);
  if (RESERVED_PREFIX.test(name)) fail(`${name}: name prefix is reserved by Claude Code`);
  if (portable.$schema !== PLUGIN_SCHEMA) fail(`${at('plugin.json')}: $schema must be ${PLUGIN_SCHEMA}`);
  for (const k of Object.keys(portable)) {
    if (!PORTABLE_KEYS.has(k)) fail(`${at('plugin.json')}: key "${k}" is not allowed by the Agent Plugins schema`);
  }

  const manifests = [['plugin.json', portable], ['.claude-plugin/plugin.json', claude]];
  if (codex) manifests.push(['.codex-plugin/plugin.json', codex]);
  for (const field of ['name', 'version', 'description', 'license', 'repository']) {
    for (const [file, m] of manifests) {
      if (m[field] !== portable[field]) fail(`${at(file)}: ${field} "${m[field]}" != plugin.json "${portable[field]}"`);
    }
  }
  if (portable.name !== name) fail(`${at('plugin.json')}: name must match folder "${name}"`);

  const iface = portable.extensions?.['com.openai']?.interface;
  if (codex && JSON.stringify(codex.interface) !== JSON.stringify(iface)) {
    fail(`${at('.codex-plugin/plugin.json')}: interface differs from plugin.json extensions["com.openai"].interface`);
  }
  for (const key of ['logo', 'composerIcon']) {
    if (iface?.[key] && !existsSync(join(dir, iface[key]))) fail(`${at('plugin.json')}: ${key} ${iface[key]} not found`);
  }
  // Claude Code spells these ...Url at the top level; Codex spells them ...URL
  // under interface. Both must be present and point to the same pages.
  for (const [claudeKey, codexKey] of [['privacyPolicyUrl', 'privacyPolicyURL'], ['termsOfServiceUrl', 'termsOfServiceURL']]) {
    if (!/^https:\/\//.test(claude[claudeKey] ?? '')) fail(`${at('.claude-plugin/plugin.json')}: ${claudeKey} must be an https URL`);
    if (iface?.[codexKey] && claude[claudeKey] !== iface[codexKey]) {
      fail(`${at('.claude-plugin/plugin.json')}: ${claudeKey} differs from interface.${codexKey}`);
    }
  }

  if (mcp.$schema !== MCP_SCHEMA) fail(`${at('mcp.json')}: $schema must be ${MCP_SCHEMA}`);
  const portableServers = mcp.mcpServers ?? {};
  for (const [id, s] of Object.entries(portableServers)) {
    if (s.type !== 'streamable-http') fail(`${at('mcp.json')}: ${id}.type must be "streamable-http"`);
    if (!/^https:\/\//.test(s.url ?? '')) fail(`${at('mcp.json')}: ${id}.url must be https`);
    const other = dotMcp[id];
    if (!other) fail(`${at('.mcp.json')}: server "${id}" missing`);
    else if (other.url !== s.url) fail(`${at('.mcp.json')}: ${id}.url differs from mcp.json`);
  }
  for (const id of Object.keys(dotMcp)) {
    if (!portableServers[id]) fail(`${at('mcp.json')}: server "${id}" missing`);
  }

  // Optional MCP Registry entry (published by scripts/publish-mcp-registry.sh).
  if (existsSync(join(dir, 'server.json'))) {
    const server = readJson(join(dir, 'server.json'));
    if (server) checkServerJson(server, portable, portableServers, at);
  }

  const skillsDir = join(dir, 'skills');
  for (const skill of existsSync(skillsDir) ? readdirSync(skillsDir) : []) {
    const file = join(skillsDir, skill, 'SKILL.md');
    if (!existsSync(file)) { fail(`${at(`skills/${skill}`)}: SKILL.md missing`); continue; }
    const fm = readFileSync(file, 'utf8').match(/^---\n([\s\S]*?)\n---/);
    const fmName = fm?.[1].match(/^name:\s*(.+)$/m)?.[1].trim();
    if (fmName !== skill) fail(`${at(`skills/${skill}/SKILL.md`)}: frontmatter name "${fmName}" must match folder`);
    if (!/^description:/m.test(fm?.[1] ?? '')) fail(`${at(`skills/${skill}/SKILL.md`)}: description missing`);
  }
}

const claudeMarket = readJson(join(ROOT, '.claude-plugin/marketplace.json'));
const codexMarket = readJson(join(ROOT, '.agents/plugins/marketplace.json'));
const listed = (market, pathOf) => (market?.plugins ?? []).map((p) => {
  if (pathOf(p) !== `./plugins/${p.name}`) fail(`marketplace entry ${p.name}: source must be ./plugins/${p.name}`);
  return p.name;
}).sort();
const expected = JSON.stringify(plugins);
if (claudeMarket) {
  if (!claudeMarket.owner?.name) fail('.claude-plugin/marketplace.json: owner.name is required');
  if (JSON.stringify(listed(claudeMarket, (p) => p.source)) !== expected) {
    fail('.claude-plugin/marketplace.json: plugin list must match ./plugins');
  }
}
if (codexMarket) {
  for (const p of codexMarket.plugins ?? []) {
    if (!p.policy?.installation || !p.policy?.authentication || !p.category) {
      fail(`.agents/plugins/marketplace.json: ${p.name} needs policy.installation, policy.authentication and category`);
    }
  }
  if (JSON.stringify(listed(codexMarket, (p) => p.source?.path)) !== expected) {
    fail('.agents/plugins/marketplace.json: plugin list must match ./plugins');
  }
}

for (const file of walk(ROOT)) {
  if (!/\.(json|md|ya?ml|mjs)$/.test(file) || file.endsWith('check-manifests.mjs')) continue;
  const text = readFileSync(file, 'utf8');
  for (const [re, label] of FORBIDDEN) {
    if (re.test(text)) fail(`${relative(ROOT, file)}: contains ${label}`);
  }
}

if (errors.length) {
  console.error(`check-manifests: ${errors.length} problem(s)\n- ${errors.join('\n- ')}`);
  process.exit(1);
}
console.log(`check-manifests: ${plugins.length} plugins OK (${plugins.join(', ')})`);
