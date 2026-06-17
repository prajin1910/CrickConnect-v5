---
name: CrickConnect API response field names
description: Correct field names for API response types in CrickConnect
---

**PlayerListResponse**: `{ players: UserProfile[], total, page, limit }` — NOT `.users`

**UserProfile** (player card data): flat structure with `userId`, `username`, `city`, `profileImage`, `role`, `skillLevel`, `availabilityStatus` — NOT nested under `.profile`

**Team**: `logo` field (not `logoUrl`)

**List players URL**: `/api/users` (GET with query params) — NOT `/api/users/players`

**Query hooks** take params as first arg (NOT inside `{ query: ... }`):
```ts
useListPlayers({ page: 1, limit: 20, city: "Karachi" })   // CORRECT
useListTeams({ search: "thunder", limit: 20 })             // CORRECT
```

**Why:** The OpenAPI spec and Orval codegen define these shapes. Confirmed via TypeScript errors during build.
