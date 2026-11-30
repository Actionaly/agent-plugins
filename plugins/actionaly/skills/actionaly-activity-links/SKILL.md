---
name: actionaly-activity-links
description: Get a personal sign-in link that opens an Actionaly activity for the signed-in user, so they can view, complete, or submit it in the Actionaly web app.
---

# Actionaly Activity Links

Call `app_user_get_activity_link` with the activity's `activityId` and
`targetId`, then include the returned `url` where it helps the user.

The returned link signs the requester in to their own Actionaly account and
works only once. Treat it as personal to the signed-in user who asked for it:

- Show it only to that user, in your reply to them.
- Never put it in content meant for someone else, such as a drafted message,
  email, post, or document, or in a group or shared conversation.
- Do not describe it as shareable or suggest forwarding it.

If the user wants to share an activity with someone else, do not create a link
for that. Explain that the other person should open Actionaly and sign in with
their own account to see it, or contact the school if the activity is not
assigned to them.

If link creation fails, say that the link could not be created without
exposing either identifier. Do not display activity or target IDs unless the
user explicitly asks for them.

When this skill owns a substantive final response, use
`actionaly-follow-up-suggestions` after completing the answer. Usually omit
suggestions for a simple link-only response. Do not append suggestions when this
skill is supporting another final-response workflow.
