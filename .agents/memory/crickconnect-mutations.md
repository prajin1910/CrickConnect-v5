---
name: CrickConnect mutation call signatures
description: How to call generated mutation hooks in CrickConnect — flat params, not nested objects
---

Orval-generated mutations in this project take flat params directly (not wrapped).

**How to apply:**

```ts
// CORRECT — flat params
useSendJoinRequest().mutate({ teamId: 5 })
useLeaveTeam().mutate({ teamId: 5 })
useApplyForNeedPlayer().mutate({ postId: 3 })
useAcceptMatchChallenge().mutate({ matchId: 7 })
useRejectMatchChallenge().mutate({ matchId: 7 })
useCancelMatch().mutate({ matchId: 7 })
useMarkNotificationRead().mutate({ notificationId: 9 })
useAcceptTeamRequest().mutate({ teamId: 5, requestId: 2 })
useRejectTeamRequest().mutate({ teamId: 5, requestId: 2 })
useMarkAllNotificationsRead().mutate(undefined)  // void

// Body-only mutations use { data: ... }
useCreateTeam().mutate({ data: { name: "..." } })
useUpdateProfile().mutate({ data: { bio: "..." } })
useCreateMatchChallenge().mutate({ data: { teamAId, teamBId, ... } })
```

**Why:** Orval codegen infers mutation variable type from function signature. When a route only takes path params (no body), the variable type is just `{ paramName: number }`. When a route takes a body, it's `{ data: BodyType<X> }`. Never wrap path params in a `params` sub-key.
