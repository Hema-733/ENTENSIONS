# Next_Play Extension — Development Log

## 2026-12-17 — Initial Diagnosis: Brave Manifest Load Error
- **Issue:** Brave failed to load `C:\Sh!t\ENTENSIONS\Next_Play` with:
  `Manifest is not valid JSON. EOF while parsing a value at line 1 column 0`
- **Root Cause:** `manifest.json`, `background.js`, and `content.js` were still empty (`0` bytes in the initial commit) when Brave attempted to read the unpacked extension, before being saved to disk.
- **Resolution:** Verified `manifest.json` saved cleanly as valid UTF-8 JSON without BOM.

---

## 2026-12-17 — Flow Fix for Infosys Springboard (`infyspringboard.onwingspan.com`)
- **Observed State:** Extension loaded on `https://infyspringboard.onwingspan.com/web/en/viewer/video/...` with a finished video (`1:11 / 1:11`), and no action occurred.
- **Root Causes Identified:**
  1. **Already-ended videos were ignored:** `content.js` only attached an `ended` event listener for future completions and skipped `play()` when `videoEl.ended` was already `true`.
  2. **No auto-injection into already-open tabs:** Reloading an unpacked MV3 extension in Brave does not inject `content.js` into tabs that are already open.
  3. **False non-video notifications & iframe blindness:** `matches: ["<all_urls>"]` + `all_frames: true` caused every non-video site and every frame without `<video>` to emit `NON_VIDEO_SECTION`, while SPA render delays could trigger premature notifications before `<video>` mounted.
  4. **In-page popup missing:** Windows/Brave can suppress OS `chrome.notifications`, so quiz/non-video alerts needed a visible in-page popup in addition to the browser notification.
  5. **User pause conflict & selector gaps:** Polling every 2.5s forced playback back on if paused manually, and `findNextButton()` didn't guard against sidebar accordions or check `<a>`/`[role='button']`/`aria-disabled`.

- **Changes Made:**
  - **`Next_Play/manifest.json` (v1.1):**
    - Scoped `content_scripts` and `host_permissions` to `*://*.onwingspan.com/*`.
    - Added `"scripting"` permission to allow injecting `content.js` into existing open tabs on install/reload/startup.
  - **`Next_Play/background.js`:**
    - Added `injectIntoExistingTabs()` on `chrome.runtime.onInstalled` and `chrome.runtime.onStartup` so the extension activates immediately on open Springboard tabs.
    - Updated `NON_VIDEO_SECTION` notifications with `requireInteraction: true` and `chrome.runtime.lastError` logging.
    - Added `FRAME_VIDEO_STATUS` relay so video iframes notify the top frame when a video is present or has ended.
  - **`Next_Play/content.js`:**
    - Added idempotent cleanup (`window.__nextPlayCleanup`) to support safe re-injection.
    - Added `isVideoEnded()` check (`videoEl.ended` or `currentTime >= duration - 0.5 && paused`) so an already-finished video immediately triggers **Next**.
    - Added automatic video vs. quiz/non-video detection after navigation (with a 4s mount grace period on `/viewer/video/` routes and fast detection on `/viewer/quiz/` or quiz DOM selectors).
    - Plays the video once per section (`tryPlayVideo()`), handles `AbortError` retries and Brave `NotAllowedError` warnings, and avoids overriding manual pauses.
    - Added visible in-page popup (`showInPagePopup()`) alongside the Chrome notification for quizzes/non-video sections.
    - Improved `findNextButton()` to exclude sidebar/accordion containers and check `button, a, [role='button']` and `aria-disabled`.

---

## 2026-12-17 — Fix Next Button Not Clicking on Infosys Springboard
- **Issue:** Extension activated, but failed to click the **Next** button to advance to the next video.
- **Root Causes Found in `Next_Play/content.js`:**
  1. **False container exclusion (`[class*='sidenav' i]`):** Angular Material's main viewport wrapper `<mat-sidenav-content class="mat-sidenav-content">` matched `[class*='sidenav' i]` inside `isInsideSidebarOrAccordion()`, causing `findNextButton()` to skip every button inside the main player/viewer area.
  2. **Hover-faded controls (`opacity: 0`):** `isElementVisible()` rejected elements with `opacity: 0`, which breaks player overlay arrows when the mouse is not hovering over the player.
  3. **No retry on missed/delayed click:** `nextTriggeredForSection` locked out further attempts even if `findNextButton()` returned `null` or the Next button hadn't finished enabling yet.
- **Fixes Applied (`Next_Play/content.js`):**
  - Replaced `[class*='sidenav' i]` / `[class*='toc' i]` with exact drawer/accordion/breadcrumb exclusions (`mat-sidenav`, `mat-drawer`, `mat-expansion-panel-header`, `ws-widget-bread-crumbs`, `.breadcrumb`).
  - Removed the `opacity === "0"` rejection in `isElementVisible()`.
  - Added `fonticon`, `mattooltip`, `ng-reflect-message`, and right-side `chevron_right` / `keyboard_arrow_right` fallbacks in `findNextButton()`.
  - Replaced one-shot `nextTriggeredForSection` with bounded retries (`MAX_NEXT_ATTEMPTS_PER_SECTION = 4`, `NEXT_RETRY_COOLDOWN_MS = 3000`).

---

## 2026-12-17 — Auto-Advance Presentations After 2 Seconds
- **Requirement:** For presentation / reading / non-quiz sections, automatically click the **Next** button after 2 seconds instead of pausing for manual action.
- **Changes Made (`Next_Play/content.js`):**
  - Added `PRESENTATION_NEXT_DELAY_MS = 2000` and reduced `POLL_INTERVAL_MS` to `1000`.
  - Added `isQuizSection()` (checks viewer URL segments, active title for `quiz`/`assessment`, and non-sidebar quiz/assessment DOM elements) so quizzes and assessments still stop and show the popup/notification.
  - Added `isExplicitVideoUrl()` vs `isExplicitNonVideoUrl()` handling in `handleTopFrame()`:
    - Quizzes/assessments -> show in-page popup + Chrome notification and wait for user.
    - Presentations / readings / PDFs / HTML modules (`isExplicitNonVideoUrl()` and not a quiz) -> automatically schedule **Next** click 2 seconds after entering the section.
    - Added `cancelPendingNextTimer("presentation")` so if a `<video>` or quiz mounts before 2s elapses, the presentation timer is cancelled immediately.

---

## 2026-12-17 — Restrict Popups & Notifications Strictly to Quizzes
- **Requirement:** Show popups/notifications **only** when the section is a quiz/assessment.
- **Changes Made (`Next_Play/content.js`):**
  - Replaced `notifyNonVideoSection()` with `notifyQuizSection()`, guarded by `isQuizSection()`.
  - Removed the `NotAllowedError` autoplay popup in `tryPlayVideo()` and the fallback non-video popup on `/viewer/video/` routes after `VIDEO_MOUNT_GRACE_MS`.
  - Added `isElementVisible(el)` check in `hasQuizDomIndicators()` so hidden DOM elements do not trigger false quiz alerts.
