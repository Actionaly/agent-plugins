# Actionaly agent plugin

The Actionaly plugin connects AI agents to Actionaly: review school activities and forms, manage notifications, and work with contacts and conversations. It bundles skills and the hosted Actionaly MCP server (`https://mcp.actionaly.com/v1`), and signs in with your Actionaly account on first use.

## Install

### Claude Code

```
/plugin marketplace add Actionaly/agent-plugins
/plugin install actionaly@actionaly
```

### Codex

```
codex plugin marketplace add Actionaly/agent-plugins
```

Then install `actionaly@actionaly` from the Codex plugin list.

### Other Agent Plugins clients

`plugins/actionaly/` is a standard [Agent Plugins 1.0](https://agent-plugins.org/specification) plugin (`plugin.json`, `mcp.json`, `skills/`). Point your client at that folder.

## Layout

The plugin ships three manifest sets so every client finds the one it reads:

| File | Read by |
| --- | --- |
| `plugin.json`, `mcp.json` | Agent Plugins clients and Codex (Codex settings live under `extensions["com.openai"]`) |
| `.claude-plugin/plugin.json`, `.mcp.json` | Claude Code |
| `.codex-plugin/plugin.json` | Older Codex versions (compatibility fallback) |

Marketplaces: `.claude-plugin/marketplace.json` (Claude Code) and `.agents/plugins/marketplace.json` (Codex).

`submissions/` holds store submission material, such as the ChatGPT app submission.

## Making changes

Edit skills under `plugins/actionaly/skills/`. When you change the name, version, description or MCP URL, update every manifest in the plugin, bump `version` in all of them, then run:

```
node scripts/check-manifests.mjs
```

CI runs the same check on every push and pull request. It also rejects dev-only endpoints (local machines, tunnels, QA) and database IDs.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License and terms

The files in this repository are released under the [MIT License](LICENSE), Copyright (c) 2026 Actionaly, Inc.

The license covers this repository only, not the Actionaly service. Using the plugin requires an Actionaly account, and your use of Actionaly through it is subject to the [Actionaly Terms of Service](https://actionaly.com/Actionaly%20Terms%20of%20Service%20-%20July%202023.pdf) and [Privacy Policy](https://actionaly.com/privacy-policy/).

The Actionaly name and logo (including `plugins/actionaly/assets/logo.png`) are trademarks of Actionaly, Inc. and are not licensed under the MIT License. Forks and derivative plugins must not use them in a way that suggests they are made or endorsed by Actionaly.
