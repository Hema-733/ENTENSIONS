
---

## 2026-12-17 — Auto-Advance Presentations After 2 Seconds
- **Requirement:** For presentation / reading / non-quiz sections, automatically click the **Next** button after 2 seconds instead of pausing for manual action.
- **Changes Made (`Next_Play/content.js`):**
  - Added `PRESENTATION_NEXT_DELAY_MS = 2000` and reduced `POLL_INTERVAL_MS` to `1000`.
  - Added `isQuizSection()` (checks viewer URL segments, active title for `quiz`/`assessment`, and non-sidebar quiz/assessment DOM elements) so quizzes and assessments still stop and show the popup/notification.
  - Added `isExplicitVideoUrl()` vs `isExplicitNonVideoUrl()` handling in `handleTopFrame()`:
    - Quizzes/assessments -> show in-page popup + Chrome notification and wait for user.
    - Presentations / readings / PDFs / HTML modules (`isExplicitNonVideoUrl()` and not a quiz) -> automatically schedule **Next** click 2 seconds after entering the section.
    - Video routes without `<video>` after the 4s mount grace period -> show the non-video fallback warning instead of skipping blindly.

---

## 2026-12-17 — Restrict Popups & Notifications Strictly to Quizzes
- **Requirement:** Show popups/notifications **only** when the section is a quiz/assessment.
- **Changes Made (`Next_Play/content.js`):**
  - Replaced `notifyNonVideoSection()` with `notifyQuizSection()`, guarded by `isQuizSection()`.
  - Removed the `NotAllowedError` autoplay popup in `tryPlayVideo()` and the fallback non-video popup on `/viewer/video/` routes after `VIDEO_MOUNT_GRACE_MS`.
  - Added `isElementVisible(el)` check in `hasQuizDomIndicators()` so hidden DOM elements do not trigger false quiz alerts.
