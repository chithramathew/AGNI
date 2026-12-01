# Play Console — content rating questionnaire (IARC)

| Question | Answer | Why |
| --- | --- | --- |
| Violence | No | No violent content |
| Blood / gore | No | — |
| Sexuality | No | — |
| Nudity | No | — |
| Profanity | No | — |
| Drugs, alcohol, tobacco | No | — |
| Gambling / simulated gambling | No | — |
| Horror / frightening content | No | — |
| User-generated content shared with others | Yes — moderated Q&A ("doubts board") | Users can post questions and answers; there is reporting and an accepted-answer mechanic |
| Users can interact online | Yes | Doubts board, leaderboard |
| Shares location | No | No location permission |
| Purchases | No | — |
| Ads | No | — |
| Unrestricted web access | No | No in-app browser |

Expected outcome: **Everyone / PEGI 3**, with the "users interact online" and
"user-generated content" disclosures.

## Moderation plan for the doubts board

1. Content is written only through `postDoubt` / `answerDoubt` callables, so it is
   attributable and rate-limited (120 writes/minute/learner).
2. A report action files a Firestore `reports` document; a scheduled function
   hides content with 3+ unresolved reports pending review.
3. Accepted answers are chosen by the asker only, which prevents vote brigading
   from promoting an answer.
