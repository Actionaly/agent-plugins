# Security policy

## Reporting a vulnerability

Please report security issues privately. Do not open a public issue, pull request, or discussion for them.

Use either channel:

- **GitHub:** open the repository's **Security** tab and choose **Report a vulnerability**.
- **Email:** write to [support@actionaly.com](mailto:support@actionaly.com) with "Security" in the subject line.

Include what you found, the steps to reproduce it, the plugin version (the `version` field in `plugins/actionaly/plugin.json`), and the AI client you used (for example Claude Code, Codex, or ChatGPT).

## Scope

In scope:

- The files in this repository: skills, plugin manifests, MCP configuration, and marketplace files.
- Ways a skill can lead an AI agent to expose data or sign-in links to the wrong person, or to take actions the user did not ask for.
- Issues in the Actionaly MCP server (`https://mcp.actionaly.com/v1`) that you reach through this plugin. Report them the same way.

## Testing guidelines

- Test only with your own Actionaly account.
- Do not access, change, or keep data that belongs to other users, students, or families. If you come across any, stop, and tell us what you saw without copying it.
- Do not include real student or family information in your report.
- Do not run denial-of-service tests, spam, or social engineering against Actionaly, schools, or families.

## Supported versions

Fixes are made to the latest version on the `main` branch. Update to the latest plugin version before reporting.
