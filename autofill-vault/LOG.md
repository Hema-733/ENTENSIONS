# Autofill Vault — Development Log

## 2026-12-08 — Initial Extension Implementation (`v1.0.0`)
- **Overview:** Built **Autofill Vault**, a Manifest V3 browser extension for passive form auto-learning and inline autofill suggestions backed by `chrome.storage.local`.
- **Files Added (`autofill-vault/`):**
  - `manifest.json` — Manifest V3 configuration (`v1.0.0`), `storage` permission, toolbar popup (`popup/popup.html`), and content script (`scripts/content.js`) running across `<all_urls>` with `all_frames: true`.
  - `scripts/content.js` — Passive form capture (`400ms` debounce, `change`, `focusout`), heuristic field key extraction (`getFieldKey`), synonym-aware partial matching (`findMatches`), Shadow DOM / React / Google Forms support, and inline suggestion dropdown UI.
  - `popup/popup.html`, `popup/popup.css`, `popup/popup.js` — Dark-theme toolbar vault manager to toggle Auto-Learn ON/OFF, search saved questions/answers, delete individual entries, clear the vault, and warn when `file://` URL access is disabled.
  - `test.html` — Local two-form test playground (`Placement Registration` & `Hackathon Signup`).
  - `README.md` & `whatToDo.md` — Architecture overview, setup instructions, and troubleshooting guide.

---

## 2026-12-17 — Added to `ENTENSIONS` Monorepo
- **Workspace Integration:** Committed `autofill-vault/` alongside `Next_Play/` in the shared `c:\Sh!t\ENTENSIONS` repository (commit `afbe257`).
- **Log Setup:** Created dedicated `autofill-vault/LOG.md` linked from the common workspace `LOG.md`.
