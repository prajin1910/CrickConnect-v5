---
name: CrickConnect /users/me route ordering
description: The /users/me GET route must be declared before /:userId wildcard
---

The route `GET /users/:userId` will catch `/users/me` if declared first, causing `parseInt("me")` → NaN → "Invalid user ID" error.

**Fix:** Always declare `GET /users/me` (and any other specific static routes under /users) BEFORE `GET /users/:userId` in the router file.

**Why:** Express matches routes in declaration order. The `/:userId` wildcard greedily captures any segment including literal strings like "me".

**How to apply:** In `artifacts/api-server/src/routes/users.ts`, the `/users/me` route must appear above the `/users/:userId` wildcard. The `/users/profile` PATCH route has the same constraint.
