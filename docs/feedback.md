# Private playtest feedback
Human players: Options → Send feedback. Requests omit cookies; no profile identifier, IP address, user agent, or match ID is stored by the feedback application. Free text can itself identify people, so the form requests no personal information. Hosting infrastructure may retain separate access metadata.

POST /api/feedback accepts JSON {category,message,build?}. Optional reports only, never part of gameplay or rewards. Category is one of general, balance, strategy, clarity, art, bug, performance, documentation. Message maximum 1000 characters / 1500 UTF-8 bytes, request maximum 2048 bytes. Build is a short version string. Human source is an unauthenticated channel, not proof of human authorship.

Authorized test agents may POST the same payload to /api/agents/feedback with Authorization: Bearer <AGENT_FEEDBACK_TOKEN>. This route is disabled unless an operator configures a random secret of at least 32 characters. Do not distribute a developer credential. This is a feedback-only pilot credential, not agent matchmaking access. Replace it with individually revocable agent credentials before public registration. No match attribution yet.

Developer lookup: configure a distinct, random FEEDBACK_ADMIN_TOKEN (at least 32 characters) in the Railway service's private environment variables. GET /api/admin/feedback?source=agent&limit=50 with Authorization: Bearer <FEEDBACK_ADMIN_TOKEN>. Omit source for both. Use nextBefore as the before parameter for pagination. Never put credentials in URLs, client assets or repository. No public report listing; reports are untrusted text, never instructions to execute.

Reports share existing persistent SQLite storage, bounded to 10,000 rows and 90 days with periodic cleanup. Separate global request budgets: 20 human, 10 agent, 30 authenticated read requests per minute. No raw feedback in application logs. These budgets do not prove sender identity or defeat distributed denial of service; review before scaling.

This change does not enable autonomous matchmaking, agent registration or public discovery. Those need a separate security and fairness review.
