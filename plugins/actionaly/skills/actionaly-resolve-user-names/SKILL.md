---
name: actionaly-resolve-user-names
description: Resolve person identifiers in Actionaly results before presenting activities, responses, or conversations to the user.
---

# Actionaly User Name Resolution

When an Actionaly result contains person identifiers, call
`app_user_get_profile` once and match the authenticated user's `_id` or a
dependent's `_id`. Present resolved people as `First Last`.

Use `firstName` and `lastName` already returned for chat participants,
contacts, responders, or impersonators. Do not replace usable returned names
with another lookup.

Use `Unknown person` when no name is available. Never expose raw, partial, or
stream user IDs, or a name-to-ID mapping, unless the user explicitly asks for
identifiers.
