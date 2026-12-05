/**
 * Extrai o ID de uma URL de mídia da Giphy (ex.: media.giphy.com, media0..4.giphy.com, i.giphy.com).
 * Aceita formatos /media/<ID>/<arquivo> e /media/v1.<hash>/<ID>/<arquivo>.
 * @param {string} urlStr
 * @returns {string}
 */
function extractGiphyId(urlStr) {
  try {
    const parsed = new URL(urlStr);
    if (parsed.protocol !== "https:") {
      return "";
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== "giphy.com" && !host.endsWith(".giphy.com")) {
      return "";
    }
    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length < 3 || segments[0] !== "media") {
      return "";
    }
    const candidate = segments[segments.length - 2];
    if (/^[A-Za-z0-9_-]{6,64}$/.test(candidate)) {
      return candidate;
    }
  } catch {
    return "";
  }
  return "";
}

/**
 * Verifica se o caminho da URL aponta para vídeo MP4 ou WebM.
 * @param {string} urlStr
 * @returns {boolean}
 */
function isVideoExtension(urlStr) {
  const cleanPath = urlStr.split(/[?#]/)[0].toLowerCase();
  return cleanPath.endsWith(".mp4") || cleanPath.endsWith(".webm");
}

/**
 * Valida e normaliza URLs de mídia aceitando HTTPS ou caminhos relativos em /__outage-gifs/.
 * @param {unknown} rawUrl
 * @param {string} assetPrefix
 * @returns {string}
 */
export function sanitizeGifUrl(rawUrl, assetPrefix = "") {
  if (typeof rawUrl !== "string") {
    return "";
  }

  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) {
    return "";
  }

  if (trimmed.startsWith("/__outage-gifs/")) {
    if (
      trimmed.includes("..") ||
      trimmed.includes("\\") ||
      trimmed.startsWith("//") ||
      trimmed.length <= "/__outage-gifs/".length
    ) {
      return "";
    }
    const cleanPrefix =
      typeof assetPrefix === "string" ? assetPrefix.trim().replace(/\/+$/, "") : "";
    return cleanPrefix ? `${cleanPrefix}${trimmed}` : trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:") {
      return parsed.href;
    }
  } catch {
    return "";
  }

  return "";
}

/**
 * Normaliza as mensagens e converte mídias da Giphy para formato leve (200.mp4 + fallback 200.webp).
 * Aceita tanto objetos `{ text, gif, gifAlt }` quanto strings simples.
 * @param {Array<string | { text?: unknown, gif?: unknown, gifAlt?: unknown }>} messages
 * @param {object} options
 * @returns {Array<{ text: string, gif: string, fallbackGif: string, mediaType: "video" | "image" | "none", gifAlt: string }>}
 */
export function resolveMessageEntries(
  messages,
  { enableGifs = true, assetPrefix = "" } = {}
) {
  if (!Array.isArray(messages)) {
    return [];
  }

  const entries = [];
  for (const item of messages) {
    if (typeof item === "string") {
      const text = item.trim();
      if (text) {
        entries.push({ text, gif: "", fallbackGif: "", mediaType: "none", gifAlt: "" });
      }
      continue;
    }

    if (!item || typeof item !== "object") {
      continue;
    }

    const text = typeof item.text === "string" ? item.text.trim() : "";
    if (!text) {
      continue;
    }

    const rawSanitized = enableGifs ? sanitizeGifUrl(item.gif, assetPrefix) : "";
    if (!rawSanitized) {
      entries.push({ text, gif: "", fallbackGif: "", mediaType: "none", gifAlt: "" });
      continue;
    }

    const gifAlt =
      typeof item.gifAlt === "string" && item.gifAlt.trim()
        ? item.gifAlt.trim()
        : "Animação de indisponibilidade";

    const giphyId = extractGiphyId(rawSanitized);
    if (giphyId) {
      entries.push({
        text,
        gif: `https://media.giphy.com/media/${giphyId}/200.mp4`,
        fallbackGif: `https://media.giphy.com/media/${giphyId}/200.webp`,
        mediaType: "video",
        gifAlt
      });
      continue;
    }

    if (isVideoExtension(rawSanitized)) {
      entries.push({
        text,
        gif: rawSanitized,
        fallbackGif: "",
        mediaType: "video",
        gifAlt
      });
      continue;
    }

    entries.push({
      text,
      gif: rawSanitized,
      fallbackGif: "",
      mediaType: "image",
      gifAlt
    });
  }

  return entries;
}
