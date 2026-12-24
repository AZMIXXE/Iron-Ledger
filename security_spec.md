# Security Specification — Iron Ledger

## 1. Data Invariants
1. Every document under `/users/{userId}`, `/users/{userId}/routines/{routineId}`, and `/users/{userId}/workouts/{workoutId}` is strictly owned by `userId`. Only the authenticated, email-verified user whose `request.auth.uid == userId` may read, list, create, update, or delete their documents.
2. `ownerId` inside every document must equal `request.auth.uid` and `userId`, and is immutable on update.
3. No PII (email, phone, street address) is stored inside Firestore documents; preferences and workout records remain strictly private to the owner.
4. `createdAt` and `updatedAt` are strictly validated against server `request.time`. `createdAt` is immutable on update.
5. All document IDs (`userId`, `routineId`, `workoutId`) must match `^[a-zA-Z0-9_\-]+$` and be at most 128 characters.
6. Every array is bounded: `Routine.exercises.size() <= 20`, `WorkoutSession.exercises.size() <= 25`, and every string has explicit `.size()` limits.
7. Every create enforces `hasAll` + `hasOnly` to block shadow fields, and every update enforces `affectedKeys().hasOnly(...)` and runs `isValid[Entity](incoming())`.

## 2. The "Dirty Dozen" Attack Payloads
1. **Cross-user routine read**: User B attempts `GET /users/userA/routines/r1` -> `PERMISSION_DENIED`.
2. **Cross-user workout list**: User B attempts `LIST /users/userA/workouts` -> `PERMISSION_DENIED`.
3. **Owner ID spoofing on create**: User A creates `/users/userA/routines/r1` with `ownerId: "userB"` -> `PERMISSION_DENIED`.
4. **Shadow field injection**: User A creates a routine containing `{ ..., isAdmin: true }` -> `PERMISSION_DENIED`.
5. **Unverified email write**: Unverified token (`email_verified: false`) creates a workout -> `PERMISSION_DENIED`.
6. **ID poisoning**: Document ID contains `/` or >128 chars or special characters -> `PERMISSION_DENIED`.
7. **Oversized string DoS**: `Routine.name` of length 500 or `WorkoutSession.notes` of length 5000 -> `PERMISSION_DENIED`.
8. **Unbounded array DoS**: `Routine.exercises` with 25 items (>20) or `WorkoutSession.exercises` with 40 items (>25) -> `PERMISSION_DENIED`.
9. **Client-forged timestamp**: `createdAt` set to a past client timestamp instead of `request.time` -> `PERMISSION_DENIED`.
10. **Immutable field mutation**: Update changes `ownerId` or `createdAt` on an existing workout -> `PERMISSION_DENIED`.
11. **Invalid enum / range poisoning**: `UserSettings.unit = "stones"`, `formula = "unknown"`, or `defaultRestSec = 99999` -> `PERMISSION_DENIED`.
12. **Blanket root collection access**: Any client attempts `GET/LIST /otherCollection/doc1` -> `PERMISSION_DENIED`.
