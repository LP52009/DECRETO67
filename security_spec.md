# Security Specification — decreto67 (Firestore)

## 1. Data Invariants

1. Every document under `/users/{userId}/...` belongs strictly to `userId == request.auth.uid` with `request.auth.token.email_verified == true`.
2. User profile documents (`/users/{userId}`) contain PII (`email`) and forbid `list` completely; only the owner can `get`, `create`, or `update` their own profile.
3. A `semestre` cannot be created unless its parent `colegio_id` exists in `/users/{userId}/colegios/{colegio_id}`.
4. An `asignatura` cannot be created unless its parent `semestre_id` exists in `/users/{userId}/semestres/{semestre_id}`.
5. A `nota` cannot be created unless its parent `asignatura_id` exists in `/users/{userId}/asignaturas/{asignatura_id}`.
6. `user_id`, parent foreign keys (`colegio_id`, `semestre_id`, `asignatura_id`), and `createdAt` are immutable after creation.
7. `valor` is strictly bounded to `[1.0, 7.0]`, `ponderacion` to `[1, 100]`, and `anio` to `[2000, 2100]`.
8. All timestamps (`createdAt`, `updatedAt`) must equal `request.time`.
9. Every `create` enforces `hasAll` + `hasOnly` and every `update` enforces `affectedKeys().hasOnly(...)` and runs the standalone `isValid[Entity]` helper.

## 2. "Dirty Dozen" Payloads (All Must Fail with `PERMISSION_DENIED`)

1. Unauthenticated read of `/users/alice/colegios/col1` (`request.auth == null`).
2. Cross-user read of `/users/bob/colegios/col1` by `alice`.
3. Cross-user `list` query on `/users/bob/notas` by `alice`.
4. Profile listing (`list` on `/users`).
5. Identity spoofing: `alice` creating `/users/alice/colegios/col1` with `{ "user_id": "bob", "nombre": "Fake" }`.
6. Ghost/shadow field injection on create: `{ "user_id": "alice", "nombre": "Liceo", "isAdmin": true, "createdAt": "<server>", "updatedAt": "<server>" }`.
7. Ghost/shadow field injection on update: updating a `nota` with `{ "titulo": "Prueba 1", "role": "admin", "updatedAt": "<server>" }`.
8. Invalid document ID poisoning: creating `/users/alice/colegios/invalid id with spaces!`.
9. Orphaned record create: creating a `semestre` pointing to non-existent `colegio_id: "missing-id"`.
10. Out-of-range grade value: creating a `nota` with `{ "valor": 8.5, "ponderacion": 150 }`.
11. Client-forged timestamp: creating a `colegio` with `createdAt` set to a past date instead of `request.time`.
12. Unverified email write: creating a `colegio` when `request.auth.token.email_verified == false`.
