# autofill-vault — Auto-Learning Form Autofill Extension

A lightweight, privacy-first **Manifest V3** browser extension that **automatically learns your answers as you fill out forms** and displays an **inline suggestion dropdown** whenever you encounter the same or similar questions again.
---

**Github:** http://github.com/Hema-733/autofill-vault

---

## 1. Core Concept: How It Works

Unlike traditional autofill tools that require tedious manual setup before use, **autofill-vault works passively in the background**:

1. **Passive Capture (Auto-Learn):** When you type an answer into a form field and move to the next box (`focusout`), autofill-vault extracts the question/label and saves your answer locally.
2. **Smart Matching:** When you click into (`focusin`) an input box on any future form, autofill-vault compares the field's question against its stored knowledge base using exact and partial keyword matching.
3. **Inline Suggestions:** If a match is found, a floating suggestion box appears directly beneath the input field—allowing you to autofill with a single click.
4. **Privacy & Security:** Password fields (`type="password"`) and sensitive hidden inputs are strictly ignored, and all learned data stays 100% offline inside `chrome.storage.local`.

---

## 2. Tech Stack & What We Are Using

* **Manifest V3:** Modern browser extension architecture for isolated script execution and security.
* **Vanilla JavaScript (ES6+):** Handles DOM event listeners (`focusin`, `focusout`), heuristic label extraction, floating UI rendering, and synthetic event dispatching (`input`, `change`) for React/Angular/Google Forms compatibility.
* **HTML5 & CSS3:** Builds the toolbar popup dashboard for viewing, searching, and managing saved answers.
* **Chrome Extension APIs:**
  * `chrome.storage.local`: Client-side JSON key-value storage keeping all learned question-answer pairs on the user's device.
  * `content_scripts`: Automatically injects the capture-and-suggest engine across webpages (`<all_urls>`).

---

## 3. Installations & Prerequisites

**No `venv`, Python backend, or `npm` packages are required.**

To build, load, and test this extension, you only need:
1. **A Chromium Browser:** Google Chrome, Microsoft Edge, or Brave.
2. **A Code Editor:** VS Code (or any text editor).

---

## 4. Updated Project Folder Structure

```text
autofill-vault/
├── manifest.json         # Manifest V3 config, permissions, and content_scripts setup
├── scripts/
│   └── content.js        # Auto-learn listener, matcher, and floating suggestion UI
├── popup/
│   ├── popup.html        # Toolbar dashboard to view, edit, or clear learned data
│   ├── popup.css         # Clean styling for the popup manager
│   └── popup.js          # Reads/deletes saved question-answer pairs from storage
├── icons/
│   ├── icon16.png        # Toolbar icon (16x16)
│   ├── icon48.png        # Extensions page icon (48x48)
│   └── icon128.png       # Installation & store icon (128x128)
└── README.md             # Project architecture and setup documentation