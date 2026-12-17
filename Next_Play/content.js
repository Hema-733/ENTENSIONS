(() => {
    // Clean up any prior instance if re-injected on extension reload
    if (typeof window.__nextPlayCleanup === "function") {
        window.__nextPlayCleanup();
    }

    const POLL_INTERVAL_MS = 1000;
    const VIDEO_MOUNT_GRACE_MS = 4000;
    const PRESENTATION_NEXT_DELAY_MS = 2000;
    const NEXT_CLICK_DELAY_ENDED_ON_LOAD_MS = 500;
    const NEXT_CLICK_DELAY_ON_ENDED_MS = 1500;
    const NEXT_PRIMARY_ICONS = new Set([
        "arrow_forward_ios",
        "navigate_next",
        "arrow_forward"
    ]);
    const NEXT_FALLBACK_ICONS = new Set([
        "chevron_right",
        "keyboard_arrow_right"
    ]);
    const MAX_NEXT_ATTEMPTS_PER_SECTION = 4;
    const NEXT_RETRY_COOLDOWN_MS = 3000;

    const isTopFrame = window === window.top;

    let lastSectionKey = "";
    let sectionStartedAt = Date.now();
    let notifiedCurrentSection = false;
    let autoPlayedCurrentSection = false;
    let nextClickAttempts = 0;
    let lastNextClickAt = 0;
    let frameHasVideo = false;
    let pendingNextTimer = null;
    let pendingNextReason = "";
    let lastFrameVideoState = "";

    function log(...args) {
        console.info("[NextPlay]", ...args);
    }

    function isElementVisible(el) {
        if (!el) return false;
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
            return false;
        }
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0;
    }

    function isElementDisabled(el) {
        if (!el) return true;
        return Boolean(
            el.disabled ||
            el.getAttribute("aria-disabled") === "true" ||
            el.classList.contains("mat-button-disabled") ||
            el.classList.contains("disabled")
        );
    }

    function safeSendMessage(payload) {
        try {
            const result = chrome.runtime.sendMessage(payload);
            if (result && typeof result.catch === "function") {
                result.catch(() => {});
            }
        } catch {
            // Ignore errors if extension context was invalidated during reload
        }
    }

    function isInsideSidebarOrAccordion(el) {
        // Only exclude actual drawer/accordion/breadcrumb containers (not mat-sidenav-content)
        return Boolean(
            el.closest("mat-sidenav, mat-drawer, mat-expansion-panel-header, ws-widget-bread-crumbs, .breadcrumb")
        );
    }

    function getMatIconName(icon) {
        return (
            icon.textContent?.trim() ||
            icon.getAttribute("fonticon")?.trim() ||
            ""
        );
    }

    function findNextButton() {
        const icons = document.querySelectorAll("mat-icon");

        // 1. Primary: Angular Material forward icons (e.g. arrow_forward_ios)
        for (const icon of icons) {
            const iconText = getMatIconName(icon);
            if (iconText && NEXT_PRIMARY_ICONS.has(iconText)) {
                const target = icon.closest("button, a, [role='button']") || icon;
                if (!isInsideSidebarOrAccordion(target) && isElementVisible(target) && !isElementDisabled(target)) {
                    return target;
                }
            }
        }

        // 2. Secondary: explicit Next aria-label / title / matTooltip
        const labeledCandidates = document.querySelectorAll(
            "button, a, [role='button']"
        );
        for (const candidate of labeledCandidates) {
            if (isInsideSidebarOrAccordion(candidate)) continue;
            const label = [
                candidate.getAttribute("aria-label"),
                candidate.getAttribute("title"),
                candidate.getAttribute("mattooltip"),
                candidate.getAttribute("ng-reflect-message")
            ]
                .filter(Boolean)
                .join(" ")
                .toLowerCase();

            if (label.includes("next") && !label.includes("prev")) {
                if (isElementVisible(candidate) && !isElementDisabled(candidate)) {
                    return candidate;
                }
            }
        }

        // 3. Fallback: right-side chevron icons in the viewer (outside drawers/accordions)
        for (const icon of icons) {
            const iconText = getMatIconName(icon);
            if (iconText && NEXT_FALLBACK_ICONS.has(iconText)) {
                const target = icon.closest("button, a, [role='button']") || icon;
                if (isInsideSidebarOrAccordion(target) || isElementDisabled(target)) continue;
                if (!isElementVisible(target)) continue;
                const rect = target.getBoundingClientRect();
                if (rect.left > window.innerWidth * 0.35) {
                    return target;
                }
            }
        }

        return null;
    }

    function findPlayButton() {
        const selectors = [
            "button.vjs-big-play-button",
            "button.vjs-play-control",
            "button[title='Play']",
            "button[aria-label='Play']",
            ".vjs-big-play-button"
        ];
        for (const selector of selectors) {
            const btn = document.querySelector(selector);
            if (btn && isElementVisible(btn)) {
                return btn;
            }
        }
        return null;
    }

    function findVideoElement() {
        return document.querySelector("video.vjs-tech, video");
    }

    function isVideoEnded(videoEl) {
        if (!videoEl) return false;
        if (videoEl.ended) return true;
        return (
            Number.isFinite(videoEl.duration) &&
            videoEl.duration > 0 &&
            videoEl.currentTime >= videoEl.duration - 0.5 &&
            videoEl.paused
        );
    }

    function isViewerPage() {
        return window.location.pathname.includes("/viewer/");
    }

    function isExplicitVideoUrl() {
        return window.location.pathname.toLowerCase().includes("/viewer/video/");
    }

    function isExplicitNonVideoUrl() {
        const path = window.location.pathname.toLowerCase();
        if (!path.includes("/viewer/")) return false;
        return !path.includes("/viewer/video/");
    }

    function hasQuizDomIndicators() {
        const candidates = document.querySelectorAll(
            "[class*='quiz' i], [class*='assessment' i], ws-viewer-quiz, app-quiz, .quiz-container"
        );
        for (const el of candidates) {
            if (!isInsideSidebarOrAccordion(el) && isElementVisible(el)) {
                return true;
            }
        }
        return false;
    }

    function isQuizSection() {
        const path = window.location.pathname.toLowerCase();
        if (/(\/|-|_)(quiz|assessment|hands-on|assignment|survey)(\/|-|_|$)/.test(path)) {
            return true;
        }
        const activeTitle =
            document.querySelector(".active-lesson, .lesson-title, h1, h2")?.textContent?.trim() || "";
        if (/\b(quiz|assessment)\b/i.test(activeTitle)) {
            return true;
        }
        return hasQuizDomIndicators();
    }

    function getCurrentSectionKey() {
        const activeTitle =
            document.querySelector(".active-lesson, .lesson-title, h1, h2")?.textContent?.trim() || "";
        return `${window.location.href}::${activeTitle}`;
    }

    function removePopup() {
        const existing = document.getElementById("next-play-popup-banner");
        if (existing) existing.remove();
    }

    function showInPagePopup(title, bodyText, isWarning = false) {
        if (!isTopFrame) return;
        removePopup();

        const banner = document.createElement("div");
        banner.id = "next-play-popup-banner";
        banner.style.cssText = [
            "position: fixed",
            "top: 20px",
            "right: 20px",
            "z-index: 2147483647",
            "max-width: 360px",
            "background: #181a20",
            "color: #f5f7fa",
            `border: 2px solid ${isWarning ? "#f59e0b" : "#3b82f6"}`,
            "border-radius: 10px",
            "padding: 14px 16px",
            "box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45)",
            "font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
            "font-size: 14px",
            "line-height: 1.45"
        ].join(";");

        const heading = document.createElement("div");
        heading.textContent = title;
        heading.style.cssText = "font-weight: 700; margin-bottom: 6px; font-size: 15px;";

        const message = document.createElement("div");
        message.textContent = bodyText;
        message.style.cssText = "color: #d1d5db; margin-bottom: 12px;";

        const closeBtn = document.createElement("button");
        closeBtn.textContent = "Got it";
        closeBtn.style.cssText = [
            "background: #2563eb",
            "color: #ffffff",
            "border: none",
            "border-radius: 6px",
            "padding: 6px 14px",
            "cursor: pointer",
            "font-weight: 600",
            "font-size: 13px"
        ].join(";");
        closeBtn.addEventListener("click", () => banner.remove());

        banner.appendChild(heading);
        banner.appendChild(message);
        banner.appendChild(closeBtn);
        document.body.appendChild(banner);
    }

    function notifyQuizSection() {
        if (notifiedCurrentSection || !isQuizSection()) return;
        notifiedCurrentSection = true;

        const title = "Action Required: Quiz / Assessment";
        const text = "This section is a quiz or assessment. Please complete it yourself.";

        log("Quiz section detected -> notifying user:", title);
        showInPagePopup(title, text);

        safeSendMessage({
            type: "NON_VIDEO_SECTION",
            title,
            text
        });
    }

    function clickNext() {
        const nextBtn = findNextButton();
        if (nextBtn) {
            log("Clicking Next button:", nextBtn.tagName, nextBtn.className || "", nextBtn.textContent?.trim());
            if (typeof nextBtn.click === "function") {
                nextBtn.click();
            } else {
                nextBtn.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, view: window }));
            }
            return true;
        }
        console.warn("[NextPlay] Next button not found or disabled.");
        return false;
    }

    function cancelPendingNextTimer(reasonFilter = "") {
        if (!pendingNextTimer) return;
        if (reasonFilter && pendingNextReason !== reasonFilter) return;
        clearTimeout(pendingNextTimer);
        pendingNextTimer = null;
        pendingNextReason = "";
    }

    function canTriggerNext() {
        if (pendingNextTimer) return false;
        if (nextClickAttempts >= MAX_NEXT_ATTEMPTS_PER_SECTION) return false;
        if (Date.now() - lastNextClickAt < NEXT_RETRY_COOLDOWN_MS) return false;
        return true;
    }

    function scheduleNextClick(delayMs, reason = "video") {
        if (!canTriggerNext()) return;
        pendingNextReason = reason;
        pendingNextTimer = setTimeout(() => {
            pendingNextTimer = null;
            pendingNextReason = "";
            nextClickAttempts += 1;
            lastNextClickAt = Date.now();
            const clicked = clickNext();
            if (!clicked) {
                log(`Next attempt ${nextClickAttempts}/${MAX_NEXT_ATTEMPTS_PER_SECTION} did not find an enabled button.`);
            }
        }, delayMs);
    }

    function tryPlayVideo(videoEl) {
        if (autoPlayedCurrentSection) return;
        // Wait until the video element has a source or loaded metadata before consuming the auto-play attempt
        if (videoEl.readyState === 0 && !videoEl.currentSrc && !videoEl.src) {
            return;
        }
        autoPlayedCurrentSection = true;

        const playBtn = findPlayButton();
        if (playBtn) {
            log("Clicking play button.");
            playBtn.click();
        }

        // Ensure playback starts even if the big play button didn't trigger it
        setTimeout(() => {
            if (videoEl.paused && !isVideoEnded(videoEl)) {
                videoEl.play().catch((err) => {
                    log("Direct play() blocked or failed:", err?.name || err);
                    if (err?.name === "AbortError") {
                        autoPlayedCurrentSection = false;
                    }
                });
            }
        }, 250);
    }

    function attachEndedListener(videoEl) {
        if (videoEl.dataset.autoNextAttached === "true") return;
        videoEl.dataset.autoNextAttached = "true";

        videoEl.addEventListener("ended", () => {
            log("Video ended event fired.");
            if (isTopFrame) {
                scheduleNextClick(NEXT_CLICK_DELAY_ON_ENDED_MS);
            } else {
                safeSendMessage({
                    type: "FRAME_VIDEO_STATUS",
                    status: "ENDED"
                });
            }
        });
    }

    function handleSubFrame() {
        const videoEl = findVideoElement();
        if (!videoEl) return;

        attachEndedListener(videoEl);

        if (isVideoEnded(videoEl)) {
            const endedStateKey = `ENDED::${videoEl.currentSrc}`;
            if (lastFrameVideoState !== endedStateKey) {
                lastFrameVideoState = endedStateKey;
                log("Sub-frame video already ended -> notifying top frame.");
                safeSendMessage({
                    type: "FRAME_VIDEO_STATUS",
                    status: "ENDED"
                });
            }
            return;
        }

        const activeStateKey = `ACTIVE::${videoEl.currentSrc}`;
        if (lastFrameVideoState !== activeStateKey) {
            lastFrameVideoState = activeStateKey;
            autoPlayedCurrentSection = false;
            safeSendMessage({
                type: "FRAME_VIDEO_STATUS",
                status: "PRESENT"
            });
        }

        if (videoEl.paused) {
            tryPlayVideo(videoEl);
        }
    }

    function handleTopFrame() {
        if (!isViewerPage()) {
            removePopup();
            return;
        }

        const sectionKey = getCurrentSectionKey();

        // Reset state when switching to a new lesson/section
        if (sectionKey !== lastSectionKey) {
            log("Section changed:", sectionKey);
            lastSectionKey = sectionKey;
            sectionStartedAt = Date.now();
            notifiedCurrentSection = false;
            autoPlayedCurrentSection = false;
            nextClickAttempts = 0;
            lastNextClickAt = 0;
            frameHasVideo = false;
            removePopup();
            cancelPendingNextTimer();
        }

        const videoEl = findVideoElement();

        if (videoEl) {
            attachEndedListener(videoEl);

            if (isVideoEnded(videoEl)) {
                if (canTriggerNext()) {
                    log("Video is already finished -> scheduling Next click.");
                    scheduleNextClick(NEXT_CLICK_DELAY_ENDED_ON_LOAD_MS, "video");
                }
            } else {
                cancelPendingNextTimer("presentation");
                if (videoEl.paused) {
                    tryPlayVideo(videoEl);
                }
            }
            return;
        }

        // If a child iframe reported a video, let the iframe handle playback & ended notification
        if (frameHasVideo) {
            cancelPendingNextTimer("presentation");
            return;
        }

        // Wait a short grace period on video routes so slow SPA renders don't cause false actions
        const elapsed = Date.now() - sectionStartedAt;

        if (isQuizSection()) {
            cancelPendingNextTimer("presentation");
            if (elapsed >= 800) {
                notifyQuizSection();
            }
            return;
        }

        if (isExplicitNonVideoUrl()) {
            // Presentation / reading / PDF / HTML module -> auto-click Next after 2 seconds
            if (elapsed >= 600 && canTriggerNext()) {
                const remainingMs = Math.max(0, PRESENTATION_NEXT_DELAY_MS - elapsed);
                log(`Presentation / non-quiz section detected -> clicking Next in ${remainingMs}ms.`);
                scheduleNextClick(remainingMs, "presentation");
            }
            return;
        }

        if (isExplicitVideoUrl() && elapsed >= VIDEO_MOUNT_GRACE_MS) {
            // No popup for non-quiz sections; keep waiting quietly for video mount
            return;
        }
    }

    function handleSection() {
        if (isTopFrame) {
            handleTopFrame();
        } else {
            handleSubFrame();
        }
    }

    function onRuntimeMessage(message) {
        if (!isTopFrame || !message || message.type !== "TOP_FRAME_VIDEO_EVENT") return;

        if (message.status === "PRESENT") {
            frameHasVideo = true;
            cancelPendingNextTimer("presentation");
        } else if (message.status === "ENDED") {
            frameHasVideo = true;
            if (canTriggerNext()) {
                log("Child frame reported video ended -> scheduling Next click.");
                scheduleNextClick(NEXT_CLICK_DELAY_ENDED_ON_LOAD_MS, "video");
            }
        }
    }

    function onNavigationEvent() {
        setTimeout(handleSection, 300);
    }

    chrome.runtime.onMessage.addListener(onRuntimeMessage);
    window.addEventListener("popstate", onNavigationEvent);
    window.addEventListener("hashchange", onNavigationEvent);

    log("Initialized in", isTopFrame ? "top frame" : "sub-frame", "on", window.location.href);
    handleSection();
    const intervalId = setInterval(handleSection, POLL_INTERVAL_MS);

    window.__nextPlayCleanup = () => {
        clearInterval(intervalId);
        if (pendingNextTimer) {
            clearTimeout(pendingNextTimer);
            pendingNextTimer = null;
        }
        chrome.runtime.onMessage.removeListener(onRuntimeMessage);
        window.removeEventListener("popstate", onNavigationEvent);
        window.removeEventListener("hashchange", onNavigationEvent);
    };
})();
