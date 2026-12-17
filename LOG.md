# Extensions Workspace — Common Development Log

Central log tracking changes across both browser extension projects in this workspace:

- **Next_Play** (`Course Auto Player & Notifier`) → [Next_Play/LOG.md](Next_Play/LOG.md)
- **Autofill Vault** (`Autofill Vault`) → [autofill-vault/LOG.md](autofill-vault/LOG.md)

---

## Timeline Across Projects

### 2026-12-08 — `autofill-vault` Initial Build (`v1.0.0`)
- Built the Manifest V3 **Autofill Vault** extension (`manifest.json`, `scripts/content.js`, `popup/*`, `test.html`, `README.md`, `whatToDo.md`) with passive form learning, synonym/partial matching, and local `chrome.storage.local` vault management.
- Details: [autofill-vault/LOG.md](autofill-vault/LOG.md)

### 2026-12-17 — `Next_Play` Initial Setup & Brave Manifest Fix
- Diagnosed Brave's `EOF while parsing a value at line 1 column 0` error (empty unsaved `manifest.json` on disk) and verified valid UTF-8 JSON.
- Implemented MV3 `v1.1` automation for `*.onwingspan.com`: auto-injection into open tabs on install/reload, handling already-ended videos, iframe video status relay, and visible quiz/non-video alerts.
- Details: [Next_Play/LOG.md](Next_Play/LOG.md)

### 2026-12-17 — `Next_Play` Next Button, Presentation & Quiz-Only Updates
- Fixed Next button detection on Infosys Springboard (`mat-sidenav-content` false exclusion, `opacity: 0` hover controls, bounded retries, and `mattooltip`/`fonticon` fallbacks).
- Added 2-second auto-advance for presentation/reading sections (`PRESENTATION_NEXT_DELAY_MS = 2000`) with quiz/video cancellation guards.
- Restricted in-page popups and Chrome notifications strictly to quiz/assessment sections.
- Details: [Next_Play/LOG.md](Next_Play/LOG.md)

### 2026-12-17 — Workspace Log Organization
- Split project-specific logs into [Next_Play/LOG.md](Next_Play/LOG.md) and [autofill-vault/LOG.md](autofill-vault/LOG.md), keeping [LOG.md](LOG.md) as the shared workspace index and timeline.
