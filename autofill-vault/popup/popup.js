const vaultList = document.getElementById("vaultList");
const searchInput = document.getElementById("searchInput");
const learnToggle = document.getElementById("learnToggle");
const statusText = document.getElementById("statusText");
const countBadge = document.getElementById("countBadge");
const clearAllBtn = document.getElementById("clearAllBtn");
const fileWarning = document.getElementById("fileWarning");

let allFields = {};

async function init() {
  if (chrome.extension?.isAllowedFileSchemeAccess) {
    chrome.extension.isAllowedFileSchemeAccess((allowed) => {
      if (!allowed && fileWarning) {
        fileWarning.classList.remove("hidden");
      }
    });
  }

  const data = await chrome.storage.local.get(["learnedFields", "autoLearnEnabled"]);
  allFields = data.learnedFields || {};
  const isEnabled = data.autoLearnEnabled !== false;

  learnToggle.checked = isEnabled;
  updateStatusLabel(isEnabled);
  renderList();
}

function updateStatusLabel(enabled) {
  statusText.textContent = enabled
    ? "Auto-learn is ON (saving as you type)"
    : "Auto-learn is PAUSED";
  statusText.style.color = enabled ? "#4ade80" : "#facc15";
}

function renderList(filter = "") {
  vaultList.innerHTML = "";
  const query = filter.toLowerCase();
  const entries = Object.entries(allFields).filter(([key, values]) => {
    return (
      key.includes(query) ||
      values.some((v) => v.toLowerCase().includes(query))
    );
  });

  countBadge.textContent = `${Object.keys(allFields).length} fields saved`;

  if (entries.length === 0) {
    vaultList.innerHTML = `<div class="empty-msg">No saved fields yet.<br/>Fill out any form to start learning!</div>`;
    return;
  }

  entries.forEach(([key, values]) => {
    const card = document.createElement("div");
    card.className = "vault-item";

    const info = document.createElement("div");
    const keyEl = document.createElement("div");
    keyEl.className = "item-key";
    keyEl.textContent = key;

    const valEl = document.createElement("div");
    valEl.className = "item-val";
    valEl.textContent = values.join(" • ");

    info.appendChild(keyEl);
    info.appendChild(valEl);

    const delBtn = document.createElement("button");
    delBtn.className = "delete-btn";
    delBtn.textContent = "✕";
    delBtn.title = "Delete field";
    delBtn.onclick = async () => {
      delete allFields[key];
      await chrome.storage.local.set({ learnedFields: allFields });
      renderList(searchInput.value);
    };

    card.appendChild(info);
    card.appendChild(delBtn);
    vaultList.appendChild(card);
  });
}

learnToggle.addEventListener("change", async () => {
  const enabled = learnToggle.checked;
  await chrome.storage.local.set({ autoLearnEnabled: enabled });
  updateStatusLabel(enabled);
});

searchInput.addEventListener("input", (e) => {
  renderList(e.target.value);
});

clearAllBtn.addEventListener("click", async () => {
  if (confirm("Clear all saved autofill data?")) {
    allFields = {};
    await chrome.storage.local.set({ learnedFields: {} });
    renderList();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.learnedFields) {
    allFields = changes.learnedFields.newValue || {};
    renderList(searchInput.value);
  }
  if (changes.autoLearnEnabled) {
    const isEnabled = changes.autoLearnEnabled.newValue !== false;
    learnToggle.checked = isEnabled;
    updateStatusLabel(isEnabled);
  }
});

init();
