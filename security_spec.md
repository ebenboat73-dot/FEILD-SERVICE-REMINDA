# Security Specification — Community Feedback Board

## 1. Data Invariants
1. No PII (email, phone, address) is ever stored in `/feedbackPosts`, `/likes`, or `/comments`. Only a short display name (`authorName`, 1–50 chars) is public.
2. Personal ministry records, Bible students, schedules, and reports remain strictly local/offline in IndexedDB and are never written to Firestore.
3. Only authenticated users with verified emails (`request.auth.token.email_verified == true`) can create posts, like/unlike posts, comment, or delete their own posts/comments.
4. `authorId` / `userId` must strictly equal `request.auth.uid` on create and remain immutable on update.
5. `likesCount` and `commentsCount` start at `0` on post creation and can only change by `+1` or `-1` atomically alongside creating/deleting the corresponding `/likes/{uid}` or `/comments/{commentId}` document via `writeBatch` (`existsAfter` / `getAfter`).
6. All `createdAt` / `updatedAt` timestamps must equal `request.time`.
7. All document IDs match `^[a-zA-Z0-9_\-]+$` with length `1..128`.
8. Every `allow list` enforces `resource.data` or parent existence and caps `request.query.limit <= 50`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail with PERMISSION_DENIED)
1. **Identity Spoofing on Post Create**: `{ authorId: "other-uid", authorName: "Bob", kind: "review", rating: 5, message: "Great", likesCount: 0, commentsCount: 0, createdAt: SERVER, updatedAt: SERVER }`
2. **Inflated Initial Likes**: `{ authorId: ME, authorName: "Alice", kind: "suggestion", rating: 0, message: "Add dark mode", likesCount: 999, commentsCount: 0, createdAt: SERVER, updatedAt: SERVER }`
3. **Ghost Field / Shadow Update**: Post create payload containing extra `{ isAdmin: true }`.
4. **Invalid Kind Enum**: Post with `kind: "spam"`.
5. **Out-of-Range Rating**: Review with `rating: 9` or `rating: 0`.
6. **Oversized Message**: Post with `message` length `> 1000`.
7. **Forged Timestamp**: Post with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`.
8. **Standalone Counter Bump (No Like Doc)**: Updating `likesCount: +1` on `/feedbackPosts/{id}` without creating `/likes/{me}` in the same batch.
9. **Like Someone Else's UID**: Creating `/feedbackPosts/{id}/likes/other-uid` with `userId: "other-uid"`.
10. **Comment Without Parent Post**: Creating `/feedbackPosts/nonexistent/comments/c1`.
11. **Delete Another User's Post/Comment**: Calling delete when `resource.data.authorId != request.auth.uid`.
12. **Unbounded List Scrape**: Listing `/feedbackPosts` without `limit <= 50` or listing another user's `/likes`.
