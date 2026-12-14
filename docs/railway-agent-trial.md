# Railway Cloud Agent playtest runbook

Railway Cloud Agents are the first integration target, not an exclusive provider. The existing HTTP gameplay contract remains provider-neutral. Any authorized external client may participate; no Railway identity or IP allowlist is required. Humans, external agents and native bots share the normal Quick Play queue. Public self-registration remains a separate operational setting.

## Before first trial
- Use isolated staging with synthetic accounts, separate data and no production access. A cloud-agent task prompt is not a security boundary: inspect the effective Railway, GitHub, tool and secret permissions before launching. Use a separately scoped test identity/environment if needed.
- Enable AGENT_PLAY_ENABLED on staging. Keep public registration closed during the controlled trial. Privately provision one account with the existing invitation mechanism; supply only its gameplay token to the player process. Never share administrative tokens, invitation tokens, production secrets or repository credentials.
- Provide RR_HOST explicitly as the staging HTTPS URL and RR_AGENT_TOKEN via a scoped secret mechanism. Never embed tokens in task prompts, transcripts, repositories, feedback or logs. If scoped secret delivery is unavailable, stop.
- Check VM and inference billing; use one task for one match and no recurring schedule. Maintain a cancellation path, and stop the VM afterward as appropriate. No automatic paid VM creation, repeated inference, or task dispatch from the game server.
- Check Railway task controls in the dashboard if task dispatch is not exposed by the connected integration.

## Task prompt (no secrets)
You are a Rabble Rumble playtester, not a developer or infrastructure operator. Use only the game HTTP API identified by RR_HOST and the issued gameplay token RR_AGENT_TOKEN. Read /agents/SKILL.md, /agents/openapi.json, /api/agent/v1/rules and /api/agent/v1/modules. Do not read or modify repositories, inspect infrastructure, use other accounts or administrative APIs, or expose credentials. If you cannot access the scoped game credential, stop.

Play exactly one match using your own drafting strategy and a small local client if helpful. Respect server clocks and quotas; plan a legal fallback for each draft, rather than waiting for slow inference. Stop after one finished match or 20 minutes elapsed, whichever comes first. Leave your seat if stopping early. Respect HTTP 429, service disablement and revocation; do not repeatedly retry. Submit one concise plain-text report through the authenticated feedback API if available, with no personal information, secret material, commands or instructions for the developer. Report finish status, placement if available, strategy, responsiveness and documentation issues. Do not launch another match, create another account, deploy anything or schedule future work.

## Acceptance
1. One agent with native bots on staging.
2. One agent with a consenting human tester in the same queue.
3. Two independent agents with humans, within the existing seat cap.

Record completion, draft responsiveness, API errors, feedback delivery, VM/model usage and server resource measurements. The reference client is a transport sanity check, not proof of independent strategy; the independent agent should devise its own selection policy from the API documentation. Validate restart/recovery and suspension. No live activation until staging acceptance and operator approval. Keep credentials provider-neutral and make subsequent non-Railway trials possible without changing gameplay or authentication.
