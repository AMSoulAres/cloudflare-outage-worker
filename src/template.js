import { resolveMessageEntries } from "./gifs.js";
import { MESSAGES } from "./messages.js";

/**
 * Escapa caracteres especiais para evitar injeção de HTML/XSS.
 * @param {unknown} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Serializa dados para script inline escapando '<' para impedir breakout de </script>.
 * @param {unknown} data
 * @returns {string}
 */
function safeJsonForScript(data) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/**
 * Renderiza a página minimalista de erro em dark mode quente.
 * @param {object} context
 */
export function renderErrorPage(context) {
  const {
    siteName = "Homelab",
    scenario,
    messages,
    initialMessageIndex = 0,
    isPreview = false
  } = context;

  const messageList =
    Array.isArray(messages) && messages.length > 0
      ? messages
      : resolveMessageEntries(MESSAGES);

  const safeIndex =
    Number.isInteger(initialMessageIndex) &&
    initialMessageIndex >= 0 &&
    initialMessageIndex < messageList.length
      ? initialMessageIndex
      : 0;

  const initialEntry = messageList[safeIndex] ?? {
    text: "Sistema indisponível.",
    gif: "",
    fallbackGif: "",
    mediaType: "none",
    gifAlt: ""
  };

  const safeSiteName = escapeHtml(siteName);
  const safeDisplayCode = escapeHtml(scenario?.displayCode || "503");
  const safeScenarioTitle = escapeHtml(scenario?.title ?? "Serviço temporariamente indisponível");
  const safeInitialMessage = escapeHtml(initialEntry.text);
  const displayCode = String(scenario?.displayCode ?? "");
  const isInitialVideo = initialEntry.mediaType === "video" && Boolean(initialEntry.gif);
  const isInitialImage = initialEntry.mediaType === "image" && Boolean(initialEntry.gif);
  const hasInitialMedia = isInitialVideo || isInitialImage;

  const gifBlockHtml = `
    <div class="gif-wrap${hasInitialMedia ? "" : " is-hidden"}" id="gif-wrap">
      <video class="outage-media${isInitialVideo ? "" : " is-hidden"}" id="outage-video"${isInitialVideo ? ` src="${escapeHtml(initialEntry.gif)}"` : ""} aria-label="${escapeHtml(initialEntry.gifAlt)}" autoplay loop muted playsinline disablepictureinpicture preload="auto" referrerpolicy="no-referrer"></video>
      <img class="outage-media${isInitialImage ? "" : " is-hidden"}" id="outage-gif"${isInitialImage ? ` src="${escapeHtml(initialEntry.gif)}"` : ""} alt="${escapeHtml(initialEntry.gifAlt)}" loading="eager" decoding="async" referrerpolicy="no-referrer" />
    </div>`;

  const previewBarHtml = isPreview
    ? `
  <nav class="preview-dock" aria-label="Alternar cenário de preview">
    <span class="preview-label">Preview</span>
    <a class="preview-pill${displayCode === "1033" ? " is-active" : ""}" href="?preview_error=1033">1033 Túnel</a>
    <a class="preview-pill${displayCode === "500" ? " is-active" : ""}" href="?preview_error=500">500 VM</a>
    <a class="preview-pill${displayCode === "502" ? " is-active" : ""}" href="?preview_error=502">502 Origem</a>
    <a class="preview-pill${displayCode === "504" ? " is-active" : ""}" href="?preview_error=504">504 Timeout</a>
  </nav>`
    : "";

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="#0d080a" />
  <title>${safeDisplayCode} · ${safeScenarioTitle} · ${safeSiteName}</title>
  <style>
    :root {
      --bg-deep: #090709;
      --bg-surface: #140c0f;
      --crimson: #e11d48;
      --ember: #f97316;
      --amber: #fbbf24;
      --text-primary: #fdf7f2;
      --text-secondary: #cbb9b1;
      --accent-soft: #fdba74;
    }

    * {
      box-sizing: border-box;
    }

    html, body {
      margin: 0;
      padding: 0;
      min-height: 100%;
    }

    body {
      font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      background:
        radial-gradient(60rem 38rem at 15% 15%, rgba(225, 29, 72, 0.14), transparent 62%),
        radial-gradient(50rem 36rem at 85% 85%, rgba(249, 115, 22, 0.12), transparent 64%),
        linear-gradient(155deg, var(--bg-deep) 0%, #10090c 52%, var(--bg-surface) 100%);
      color: var(--text-primary);
      min-height: 100svh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: ${isPreview ? "2rem 1.5rem 5.5rem" : "2rem 1.5rem"};
      -webkit-font-smoothing: antialiased;
    }

    .page {
      width: 100%;
      max-width: 44rem;
      text-align: center;
    }

    .status-code {
      margin: 0 0 0.75rem;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: clamp(3.75rem, 11vw, 6.25rem);
      font-weight: 900;
      line-height: 1;
      letter-spacing: -0.04em;
      color: #ffffff;
    }

    .title {
      margin: 0 0 1.25rem;
      font-size: 1.05rem;
      font-weight: 600;
      letter-spacing: 0.01em;
      color: var(--accent-soft);
    }

    .gif-wrap {
      margin: 0 auto 1.75rem;
      display: flex;
      justify-content: center;
    }

    .gif-wrap.is-hidden {
      display: none;
    }

    .outage-media {
      display: block;
      max-width: min(100%, 22rem);
      max-height: 14rem;
      width: auto;
      height: auto;
      border-radius: 16px;
      object-fit: cover;
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.45);
      transition: opacity 0.18s ease, transform 0.18s ease;
    }

    .outage-media.is-hidden {
      display: none;
    }

    .outage-media.is-swapping {
      opacity: 0;
      transform: scale(0.98);
    }

    .headline {
      margin: 0 auto 2.25rem;
      font-size: clamp(1.5rem, 3.6vw, 2.35rem);
      line-height: 1.28;
      font-weight: 700;
      letter-spacing: -0.025em;
      color: var(--text-primary);
      text-wrap: balance;
      transition: opacity 0.18s ease, transform 0.18s ease;
    }

    .headline.is-swapping {
      opacity: 0;
      transform: translateY(4px);
    }

    .shuffle-btn {
      appearance: none;
      border-radius: 999px;
      padding: 0.78rem 1.5rem;
      font-family: inherit;
      font-size: 0.94rem;
      font-weight: 600;
      cursor: pointer;
      color: var(--text-primary);
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid rgba(251, 146, 60, 0.34);
      transition: transform 0.16s ease, background-color 0.16s ease, border-color 0.16s ease;
    }

    .shuffle-btn:hover {
      background: rgba(249, 115, 22, 0.14);
      border-color: rgba(251, 191, 36, 0.58);
      transform: translateY(-1px);
    }

    .shuffle-btn:active {
      transform: translateY(1px);
    }

    .shuffle-btn:focus-visible {
      outline: 2px solid var(--amber);
      outline-offset: 3px;
    }

    /* Barra de Preview (exibida apenas em modo preview) */
    .preview-dock {
      position: fixed;
      bottom: 1rem;
      left: 50%;
      transform: translateX(-50%);
      z-index: 20;
      display: flex;
      align-items: center;
      gap: 0.4rem;
      padding: 0.45rem 0.65rem;
      border-radius: 999px;
      background: rgba(16, 10, 12, 0.92);
      border: 1px solid rgba(251, 146, 60, 0.35);
      box-shadow: 0 14px 36px rgba(0, 0, 0, 0.65);
      backdrop-filter: blur(12px);
      max-width: calc(100vw - 1.5rem);
      overflow-x: auto;
    }

    .preview-label {
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: var(--amber);
      padding: 0 0.45rem;
    }

    .preview-pill {
      text-decoration: none;
      font-size: 0.75rem;
      font-weight: 600;
      color: var(--text-secondary);
      padding: 0.35rem 0.7rem;
      border-radius: 999px;
      white-space: nowrap;
      transition: background-color 0.15s ease, color 0.15s ease;
    }

    .preview-pill:hover {
      background: rgba(255, 255, 255, 0.08);
      color: var(--text-primary);
    }

    .preview-pill.is-active {
      background: linear-gradient(135deg, var(--crimson), var(--ember));
      color: #fff;
    }

    @media (prefers-reduced-motion: reduce) {
      .headline,
      .outage-media,
      .shuffle-btn {
        transition: none;
      }
    }
  </style>
</head>
<body>
  <main class="page" aria-labelledby="main-message">
    <p class="status-code">${safeDisplayCode}</p>
    ${gifBlockHtml}
    <h1 class="headline" id="main-message">${safeInitialMessage}</h1>
    <p class="title">Recomendação: ${safeScenarioTitle}</p>
    <button type="button" class="shuffle-btn" id="shuffle-msg-btn">Outra desculpa</button>
  </main>

  ${previewBarHtml}

  <script>
    (() => {
      const MESSAGES = ${safeJsonForScript(messageList)};
      let currentMsgIdx = ${safeIndex};
      let swapTimer = null;
      const failedUrls = new Set();

      const msgEl = document.getElementById("main-message");
      const shuffleBtn = document.getElementById("shuffle-msg-btn");
      const gifWrapEl = document.getElementById("gif-wrap");
      const videoEl = document.getElementById("outage-video");
      const gifEl = document.getElementById("outage-gif");

      const unloadVideo = () => {
        if (!videoEl) {
          return;
        }
        videoEl.pause();
        if (videoEl.hasAttribute("src")) {
          videoEl.removeAttribute("src");
          videoEl.load();
        }
        videoEl.classList.add("is-hidden");
        videoEl.classList.remove("is-swapping");
      };

      const unloadImage = () => {
        if (!gifEl) {
          return;
        }
        if (gifEl.hasAttribute("src")) {
          gifEl.removeAttribute("src");
        }
        gifEl.classList.add("is-hidden");
        gifEl.classList.remove("is-swapping");
      };

      const showImage = (url, alt) => {
        if (!gifEl || !gifWrapEl || !url || failedUrls.has(url)) {
          unloadVideo();
          unloadImage();
          if (gifWrapEl) {
            gifWrapEl.classList.add("is-hidden");
          }
          return;
        }
        unloadVideo();
        gifWrapEl.classList.remove("is-hidden");
        gifEl.classList.remove("is-hidden");

        if (gifEl.getAttribute("src") === url) {
          gifEl.alt = alt || "Animação de indisponibilidade";
          gifEl.classList.remove("is-swapping");
          return;
        }

        gifEl.classList.add("is-swapping");
        gifEl.alt = alt || "Animação de indisponibilidade";
        gifEl.src = url;
        if (gifEl.complete) {
          gifEl.classList.remove("is-swapping");
        }
      };

      const showVideo = (url, alt) => {
        if (!videoEl || !gifWrapEl || !url || failedUrls.has(url)) {
          return false;
        }
        unloadImage();
        gifWrapEl.classList.remove("is-hidden");
        videoEl.classList.remove("is-hidden");

        if (videoEl.getAttribute("src") === url) {
          videoEl.setAttribute("aria-label", alt || "Animação de indisponibilidade");
          videoEl.classList.remove("is-swapping");
          videoEl.muted = true;
          videoEl.play().catch(() => {});
          return true;
        }

        videoEl.pause();
        if (videoEl.hasAttribute("src")) {
          videoEl.removeAttribute("src");
          videoEl.load();
        }
        videoEl.classList.add("is-swapping");
        videoEl.muted = true;
        videoEl.setAttribute("aria-label", alt || "Animação de indisponibilidade");
        videoEl.src = url;
        videoEl.play().catch(() => {});
        if (videoEl.readyState >= 2) {
          videoEl.classList.remove("is-swapping");
        }
        return true;
      };

      const showMediaForMessage = (entry) => {
        if (!gifWrapEl) {
          return;
        }
        const url = entry && typeof entry.gif === "string" ? entry.gif : "";
        const fallback = entry && typeof entry.fallbackGif === "string" ? entry.fallbackGif : "";
        const mediaType = entry && entry.mediaType ? entry.mediaType : "none";
        const alt = entry && entry.gifAlt ? entry.gifAlt : "Animação de indisponibilidade";

        if (mediaType === "video" && url && !failedUrls.has(url)) {
          showVideo(url, alt);
          return;
        }

        if (mediaType === "video" && fallback && !failedUrls.has(fallback)) {
          showImage(fallback, alt);
          return;
        }

        if (mediaType === "image" && url && !failedUrls.has(url)) {
          showImage(url, alt);
          return;
        }

        unloadVideo();
        unloadImage();
        gifWrapEl.classList.add("is-hidden");
      };

      if (videoEl && gifWrapEl) {
        const clearVideoSwap = () => videoEl.classList.remove("is-swapping");
        videoEl.addEventListener("loadeddata", clearVideoSwap);
        videoEl.addEventListener("canplay", clearVideoSwap);
        videoEl.addEventListener("error", () => {
          const failedSrc = videoEl.getAttribute("src");
          if (!failedSrc) {
            return;
          }
          failedUrls.add(failedSrc);
          const entry = MESSAGES[currentMsgIdx];
          if (entry && entry.fallbackGif && !failedUrls.has(entry.fallbackGif)) {
            showImage(entry.fallbackGif, entry.gifAlt);
          } else {
            unloadVideo();
            unloadImage();
            gifWrapEl.classList.add("is-hidden");
          }
        });
      }

      if (gifEl && gifWrapEl) {
        gifEl.addEventListener("load", () => {
          gifEl.classList.remove("is-swapping");
        });

        gifEl.addEventListener("error", () => {
          const failedSrc = gifEl.getAttribute("src");
          if (!failedSrc) {
            return;
          }
          failedUrls.add(failedSrc);
          unloadImage();
          gifWrapEl.classList.add("is-hidden");
        });
      }

      document.addEventListener("visibilitychange", () => {
        if (!videoEl) {
          return;
        }
        if (document.hidden) {
          videoEl.pause();
        } else if (!videoEl.classList.contains("is-hidden") && videoEl.getAttribute("src")) {
          videoEl.play().catch(() => {});
        }
      });

      if (shuffleBtn && msgEl && MESSAGES.length > 1) {
        shuffleBtn.addEventListener("click", () => {
          let nextIdx = currentMsgIdx;
          for (let i = 0; i < 6 && nextIdx === currentMsgIdx; i++) {
            nextIdx = Math.floor(Math.random() * MESSAGES.length);
          }
          if (nextIdx === currentMsgIdx) {
            nextIdx = (currentMsgIdx + 1) % MESSAGES.length;
          }
          currentMsgIdx = nextIdx;
          const nextEntry = MESSAGES[currentMsgIdx];

          if (swapTimer !== null) {
            window.clearTimeout(swapTimer);
          }

          msgEl.classList.add("is-swapping");
          if (videoEl && !videoEl.classList.contains("is-hidden")) {
            videoEl.classList.add("is-swapping");
          }
          if (gifEl && !gifEl.classList.contains("is-hidden")) {
            gifEl.classList.add("is-swapping");
          }

          swapTimer = window.setTimeout(() => {
            swapTimer = null;
            msgEl.textContent = nextEntry.text;
            msgEl.classList.remove("is-swapping");
            showMediaForMessage(nextEntry);
          }, 130);
        });
      }
    })();
  </script>
</body>
</html>`;
}
