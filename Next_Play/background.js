const FALLBACK_ICON =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

const TARGET_URL_PATTERNS = ["*://*.onwingspan.com/*"];

// Automatically inject content.js into already-open Springboard tabs when installed or reloaded
async function injectIntoExistingTabs() {
    try {
        const tabs = await chrome.tabs.query({ url: TARGET_URL_PATTERNS });
        for (const tab of tabs) {
            if (!tab.id) continue;
            chrome.scripting.executeScript({
                target: { tabId: tab.id, allFrames: true },
                files: ["content.js"]
            }).catch((err) => {
                console.warn("[NextPlay] Failed to inject into tab", tab.id, err);
            });
        }
    } catch (err) {
        console.warn("[NextPlay] Tab query failed:", err);
    }
}

chrome.runtime.onInstalled.addListener(() => {
    injectIntoExistingTabs();
});

chrome.runtime.onStartup.addListener(() => {
    injectIntoExistingTabs();
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (!message || !message.type) return;

    if (message.type === "NON_VIDEO_SECTION") {
        chrome.notifications.create(
            `next-play-non-video-${Date.now()}`,
            {
                type: "basic",
                iconUrl: FALLBACK_ICON,
                title: message.title || "Action Required: Quiz / Non-Video Section",
                message: message.text || "This section is not a video. Please complete it yourself.",
                priority: 2,
                requireInteraction: true
            },
            () => {
                if (chrome.runtime.lastError) {
                    console.warn("[NextPlay] Notification error:", chrome.runtime.lastError.message);
                }
            }
        );
    } else if (message.type === "FRAME_VIDEO_STATUS" && sender.tab?.id) {
        // Relay video state from an iframe back to the top frame in the same tab
        chrome.tabs.sendMessage(
            sender.tab.id,
            {
                type: "TOP_FRAME_VIDEO_EVENT",
                status: message.status
            },
            { frameId: 0 }
        ).catch(() => {});
    }
});
