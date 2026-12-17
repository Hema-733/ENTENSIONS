# Autofill Vault

A lightweight, privacy-first **Manifest V3** browser extension that automatically learns form answers as you type and surfaces inline autofill suggestions when you encounter the same or similar fields on future forms.

**Repository:** https://github.com/Hema-733/autofill-vault

---

## Features

- **Passive Auto-Learning:** Captures values automatically after you stop typing (`400ms` debounce), on `change`, or when leaving a field (`focusout`), keeping up to 3 recent values per field key.
- **Smart Field Detection (`getFieldKey`):** Extracts normalized question keys from `<label for="...">`, Google Forms `[role="listitem"]` headings, `aria-labelledby`, `aria-label`, nearby DOM labels, `placeholder`, `name`, and `id` (filtering out generic placeholders like `"Click here"` and auto-generated IDs).
- **Synonym & Partial Matching (`findMatches`):** Ranks saved answers by exact match, substring match, and synonym-aware token overlap (e.g., `GitHub Profile URL` ↔ `GitHub Profile`, `Current CGPA` ↔ `CGPA`, `Email Address` ↔ `Work Email`).
- **Modern Web Compatibility:** Works across iframes (`all_frames: true`), Shadow DOM inputs (`composedPath()`), and React/controlled inputs (using native property setters + synthetic `input`/`change` events).
- **Popup Vault Manager:** Toggle Auto-Learn ON/OFF, search saved questions or answers, delete individual entries, or clear the entire vault.
- **100% Local & Private:** Stores data strictly offline in `chrome.storage.local` and ignores `password`, `hidden`, `file`, `checkbox`, `radio`, `submit`, `button`, `reset`, `image`, `range`, `color`, `disabled`, and `readOnly` inputs.

---

## Project Structure

```text
autofill-vault/
├── manifest.json         # Manifest V3 config, storage permission, and content_scripts setup
├── scripts/
│   └── content.js        # Field key extractor, matcher, storage queue, and suggestion UI
├── popup/
│   ├── popup.html        # Toolbar popup markup
│   ├── popup.css         # Dark-theme popup styles
│   └── popup.js          # Vault search, toggle, delete/clear, and file-URL warning
├── test.html             # Local two-form test playground (Teach & Test Autofill)
└── whatToDo.md           # Project notes and architecture overview
```

---

## Installation (Developer Mode)

1. Clone or download this repository (`c:\Sh!t\autofill-vault`).
2. Open your Chromium browser and go to `chrome://extensions`.
3. Enable **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `autofill-vault` folder.
5. *(Optional, for local `file://` testing)* Click **Details** on **Autofill Vault** and enable **Allow access to file URLs**.

---

## Testing Locally

1. Open [test.html](test.html) in your browser (with **Allow access to file URLs** enabled), or serve the folder over HTTP:
   ```powershell
   python -m http.server 8080
   ```
   and visit `http://localhost:8080/test.html`.
2. Fill out the fields in **1. Placement Registration (Teach)** (e.g., `Full Name`, `Register Number`, `GitHub Profile URL`, `Current CGPA`).
3. Click into any field in **2. Hackathon Signup (Test Autofill)** to open the floating `⚡` suggestion dropdown and click an option to autofill it.
4. Click the **Autofill Vault** toolbar icon to view, search, pause, or clear saved fields.

### Troubleshooting

- **Popup shows `0 fields saved` on `test.html`:** Make sure **Allow access to file URLs** is turned ON in `chrome://extensions` → **Details** (the popup displays a yellow warning banner if this is disabled), reload the extension, and refresh `test.html`.
- **Verify injection in DevTools:** Press `F12` → **Console** on the form page. You should see:
  - `⚡ Autofill Vault: Loaded and watching forms!` on page load
  - `✅ Autofill Vault Saved: [...]` when a field is saved
