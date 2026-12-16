# FastMoon REST API v1

Base URL: `https://api.example.com/v1`

All responses use JSON. Successful responses are returned as `{ "data": ..., "error": null }`. Errors use `{ "data": null, "error": { "message": "..." } }`.

Admin routes require `Authorization: Bearer <token>`. Tokens are opaque random values; only their SHA-256 hashes are stored server-side. Passwords are stored with PHP `password_hash`.

## Health and authentication

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API and database health |
| GET | `/auth/status` | Public | Check whether first-admin registration is available |
| POST | `/auth/bootstrap` | Public, one time | Create the first admin using `name`, `email`, `password` (once only) |
| POST | `/auth/login` | Public | Login with `email`, `password` |
| POST | `/auth/logout` | Admin | Revoke the current bearer token |
| GET | `/me` | Admin | Current administrator |

## Exams

| Method | Path | Access | Purpose |
|---|---|---|---|
| GET | `/exams` | Admin | List owned exams and counts |
| POST | `/exams` | Admin | Create a draft exam with questions |
| GET | `/exams/{examId}` | Admin | Read exam and private answer key |
| POST | `/exams/{examId}/publish` | Admin | Publish an exam |
| GET | `/public/{slug}` | Public | Read a published exam without its answer key |
| POST | `/public/{slug}/submissions` | Public | Submit a candidate's answers |
| GET | `/exams/{examId}/submissions` | Admin | Read submissions and answers |
| POST | `/submissions/{submissionId}/grade` | Admin | Grade all essay questions |

### Create exam request

```json
{
  "title": "Science midterm",
  "description": "Chapters 1–3",
  "duration_minutes": 35,
  "collect_phone": false,
  "collect_national_id": false,
  "questions": [
    {
      "type": "mcq",
      "prompt": "Which option is correct?",
      "options": ["A", "B", "C", "D"],
      "correct_answer": "B",
      "points": 2,
      "required": true
    },
    {
      "type": "short",
      "prompt": "Name the process.",
      "accepted_answers": ["evaporation", "Evaporation"],
      "points": 1,
      "required": true
    },
    {
      "type": "essay",
      "prompt": "Explain your reasoning.",
      "points": 5,
      "required": false
    }
  ]
}
```

Question types are `mcq`, `short`, and `essay`. MCQ questions accept 2–6 unique options. Short answers are auto-graded by normalized exact-match comparison. Essay questions remain pending until an administrator grades them.

### Submit answers

```json
{
  "full_name": "Candidate Name",
  "phone": "+491234567890",
  "national_id": "0123456789",
  "answers": {
    "QUESTION_UUID_1": "B",
    "QUESTION_UUID_2": "Evaporation",
    "QUESTION_UUID_3": "Free-form essay response"
  }
}
```

`phone` and `national_id` are only expected when enabled on that exam. A phone number is encrypted at rest with AES-256-GCM. The raw national ID is never written to the database; a keyed HMAC fingerprint is retained for duplicate prevention. The national ID fingerprint is still personal data and must be treated accordingly.

### Grade essay questions

```json
{
  "marks": [
    { "question_id": "ESSAY_QUESTION_UUID", "score": 4 }
  ]
}
```

Send exactly one mark for every essay question in the submission. Scores must be between zero and that question's maximum points. The resulting submission status becomes `reviewed`.

## Operational constraints

- The frontend timer is client-side only. It is not authoritative server-side timing or proctoring.
- This version does not implement SMS OTP, verified phone ownership, official national-ID verification, exam attempt resumption, or anti-cheating controls.
- Configure exact allowed origins in `fapi/config.php`; do not use `*` for the admin API.
