---
name: actionaly-briefing
description: Prepare an inline Actionaly briefing when the user asks what is pending, due, or needs attention in Actionaly.
---

# Actionaly Briefing

## Gather the activities

Call `app_user_list_pending_activities` with:

- `page_size`: `50`
- `scope`: `all`
- `sort`: `dueDate_asc`
- `summary`: `false`
- `fields`: `title`, `type`, `status`, `dueDate`, `updatedDate`,
  `displayName`, `concernedEntityId`, `targetId`, and `activityId`

Follow `next_cursor` until it is null. Reuse `actionaly-resolve-user-names`
before presenting people and `actionaly-activity-links` for each displayed
activity.

## Prepare the briefing

- Strip HTML from excerpts and use the title and excerpt to write a short,
  task-focused label.
- For newsletters with the same normalized title and type, keep only the item
  with the newest `updatedDate`.
- Classify items as **Overdue** when the due date is past, **Due today** when it
  is today, **Due soon** when it is later, and **To read** when it is a
  newsletter, informational item, or has no due date. Newsletters are always
  **To read**.
- Use full resolved names consistently. Keep due dates on overdue and due-soon
  items.

Write the result directly in chat, with this section order and no empty
sections:

```text
☕ Actionaly — [Weekday, Month D]
[non-zero bucket counts separated by ·]

⚠️ Overdue
• [emoji] [Full name] — [short label] — was due [date] → [link]

🔔 Due today
🕒 Due soon
📬 To read
```

Use an appropriate item emoji, keep each activity on one line, and place its
link at the end. If no activities remain, respond with
`Nothing pending in Actionaly. ✓`. If one or more link calls fail, omit those
links and add one brief note after the briefing.

After a non-empty briefing, when this skill owns the final response, use
`actionaly-follow-up-suggestions`. Do not append suggestions to an empty
briefing or when this skill is supporting another final-response workflow.
