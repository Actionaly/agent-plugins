---
name: actionaly-follow-up-suggestions
description: >
  Compose optional next-question suggestions after a completed parent-facing
  Actionaly response. Use when another Actionaly skill delegates final-response
  follow-ups or the user asks for related next questions about the current
  Actionaly result. Do not use for initial product capability questions or
  merely because a supporting Actionaly helper ran.
---

# Actionaly Follow-Up Suggestions

Help the parent find a useful next question based on the available conversation.
Generate suggestions for the current context rather than using a fixed question
bank or rotating through standard topics.

## Decide whether suggestions help

Only the workflow composing the final parent-facing response evaluates and
appends suggestions. Complete the current request first, then consider the
parent's goal, established facts, unanswered questions, previous suggestions,
and stated preferences.

Offer zero, one, or two questions. Zero is appropriate when there is no useful
next step or when context is insufficient. Skip unsolicited suggestions when:

- The response is an Actionaly welcome menu.
- The parent is ending the conversation or requested brevity or no suggestions.
- A clarification or error remains unresolved.
- The exchange is sensitive and suggestions would distract from the response.
- The previous assistant response already included unsolicited suggestions.

An explicit request for more questions may override the cadence rule, but not
relevance or capability limits.

## Select grounded questions

Each suggestion must connect to the current topic, add something beyond the
completed answer, and be answerable using available evidence or tools. Do not
presuppose unverified problems, counts, trends, deadlines, causes, or
relationships. Respect the current child and topic unless the parent signaled a
broader goal, and do not repeat a suggestion that the parent ignored or declined
unless new information makes it meaningfully different.

Use established names and titles, never internal person identifiers. Do not
treat absent or partial results as proof that no records exist. Distinguish
outstanding work from confirmed missing work and recent assignment grades from
enrollment final grades. Check capabilities against the live tool inventory
rather than assuming a plugin capability.

## Present and continue

Append a short invitation such as `You could ask:` followed by one or two plain
text bullets phrased in the parent's voice. Do not explain the selection process
or present suggestions as urgent instructions.

Do not retrieve additional personal data solely to manufacture suggestions.
When the parent selects a suggestion or refers to its position, resolve it
against the most recent suggestions and answer it using the relevant Actionaly
skills. Clarify only when the reference is ambiguous.

Suggestions do not authorize submitting forms, sending messages, acknowledging
notifications, changing settings, or performing any other mutation. This skill
does not run in the background, store conversation history, or trigger a new
turn by itself.
