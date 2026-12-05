import { resolveMessageEntries } from "./gifs.js";
import { MESSAGES, pickRandomIndex, resolveScenario } from "./messages.js";
import { renderErrorPage } from "./template.js";

const DEFAULT_INTERCEPT_STATUSES = [
  500, 502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 530
];

const PREVIEW_CODE_MAP = {
  "1033": 530,
  "530": 530,
  "500": 500,
  "502": 502,
  "503": 503,
  "504": 504
};

const PRESERVABLE_STATUSES = new Set([500, 502, 503, 504]);

/**
 * Lê e normaliza as variáveis de ambiente por requisição (sem estado global mutável).
 * @param {Record<string, string | undefined>} env
 */
function parseConfig(env = {}) {
  const rawStatuses =
    typeof env.INTERCEPT_STATUSES === "string" && env.INTERCEPT_STATUSES.trim()
      ? env.INTERCEPT_STATUSES
      : DEFAULT_INTERCEPT_STATUSES.join(",");

  const interceptSet = new Set(
    rawStatuses
      .split(",")
      .map((item) => Number.parseInt(item.trim(), 10))
      .filter((code) => Number.isInteger(code) && code >= 400 && code <= 599)
  );

  if (interceptSet.size === 0) {
    for (const code of DEFAULT_INTERCEPT_STATUSES) {
      interceptSet.add(code);
    }
  }

  const enableGifs =
    String(env.ENABLE_GIFS ?? "true").trim().toLowerCase() !== "false" &&
    String(env.GIF_MODE ?? "").trim().toLowerCase() !== "off";

  return {
    siteName:
      typeof env.SITE_NAME === "string" && env.SITE_NAME.trim()
        ? env.SITE_NAME.trim()
        : "Homelab",
    interceptSet,
    responseStatusMode:
      String(env.RESPONSE_STATUS ?? "503").trim().toLowerCase() === "preserve"
        ? "preserve"
        : "503",
    enablePreview: String(env.ENABLE_PREVIEW ?? "true").trim().toLowerCase() !== "false",
    enableGifs,
    assetPrefix: typeof env.ASSET_PREFIX === "string" ? env.ASSET_PREFIX.trim() : ""
  };
}

/**
 * Resolve o código HTTP que será devolvido ao cliente/monitor.
 * Mantém 503 por padrão para que monitores externos detectem indisponibilidade sem cache.
 * @param {number} originalStatus
 * @param {string} mode
 * @param {boolean} isPreview
 * @returns {number}
 */
function resolveReturnedStatus(originalStatus, mode, isPreview) {
  if (isPreview) {
    return 200;
  }
  if (mode === "preserve" && PRESERVABLE_STATUSES.has(originalStatus)) {
    return originalStatus;
  }
  return 503;
}

/**
 * Verifica se o cliente solicitou resposta estritamente em JSON (ex.: chamadas de API).
 * @param {Request} request
 * @returns {boolean}
 */
function prefersJsonResponse(request) {
  const accept = (request.headers.get("Accept") || "").toLowerCase();
  if (!accept) {
    return false;
  }
  return (
    accept.includes("application/json") &&
    !accept.includes("text/html") &&
    !accept.includes("*/*")
  );
}

/**
 * Constrói a resposta personalizada (HTML ou JSON) para indisponibilidade ou preview.
 */
function buildOutageResponse({
  request,
  url,
  config,
  originalStatus,
  rayId,
  cfErrorType,
  isPreview
}) {
  const scenario = resolveScenario(originalStatus);
  const returnedStatus = resolveReturnedStatus(
    originalStatus,
    config.responseStatusMode,
    isPreview
  );
  const resolvedMessages = resolveMessageEntries(MESSAGES, {
    enableGifs: config.enableGifs,
    assetPrefix: config.assetPrefix
  });
  const messageIndex = pickRandomIndex(resolvedMessages.length);
  const messageEntry = resolvedMessages[messageIndex] ?? {
    text: "Sistema indisponível.",
    gif: "",
    gifAlt: ""
  };
  const message = messageEntry.text;
  const timestampIso = new Date().toISOString();

  if (!isPreview) {
    console.error(
      JSON.stringify({
        event: "origin_error_intercepted",
        scenario: scenario.id,
        originalStatus,
        returnedStatus,
        host: url.hostname,
        path: url.pathname,
        rayId,
        cfErrorType
      })
    );
  }

  const headers = new Headers({
    "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
    Pragma: "no-cache",
    "Retry-After": "30",
    "X-Original-Status": String(originalStatus),
    "X-Outage-Scenario": scenario.id,
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow"
  });

  if (isPreview) {
    headers.set("X-Preview-Mode", "true");
  }

  if (request.method === "HEAD") {
    return new Response(null, { status: returnedStatus, headers });
  }

  if (prefersJsonResponse(request)) {
    headers.set("Content-Type", "application/json; charset=UTF-8");
    return new Response(
      JSON.stringify({
        error: true,
        scenario: scenario.id,
        code: scenario.displayCode,
        originalStatus,
        returnedStatus,
        title: scenario.title,
        message,
        gif: messageEntry.gif || null,
        description: scenario.description,
        host: url.hostname,
        path: url.pathname,
        rayId,
        timestamp: timestampIso
      }),
      { status: returnedStatus, headers }
    );
  }

  const html = renderErrorPage({
    siteName: config.siteName,
    scenario,
    messages: resolvedMessages,
    initialMessageIndex: messageIndex,
    isPreview
  });

  headers.set("Content-Type", "text/html; charset=UTF-8");
  headers.set(
    "Content-Security-Policy",
    "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src 'self' https: data:; media-src 'self' https:; base-uri 'none'; form-action 'none'"
  );

  return new Response(html, { status: returnedStatus, headers });
}

export default {
  async fetch(request, env, ctx) {
    const config = parseConfig(env);
    const url = new URL(request.url);

    // Modo preview via ?preview_error=1033|500|502|504 ou acesso direto no subdomínio *.workers.dev
    if (
      config.enablePreview &&
      (url.searchParams.has("preview_error") || url.hostname.endsWith(".workers.dev"))
    ) {
      const requested = (url.searchParams.get("preview_error") || "1033").trim();
      const previewStatus = PREVIEW_CODE_MAP[requested] ?? 530;
      const previewRayId = request.headers.get("cf-ray") || "preview-local";

      return buildOutageResponse({
        request,
        url,
        config,
        originalStatus: previewStatus,
        rayId: previewRayId,
        cfErrorType: null,
        isPreview: true
      });
    }

    // Preserva conexões WebSocket (ex.: Jellyfin/Nextcloud/Portainer) sem interferência
    if (request.headers.get("Upgrade")?.toLowerCase() === "websocket") {
      return fetch(request);
    }

    try {
      const response = await fetch(request);

      if (!config.interceptSet.has(response.status)) {
        return response;
      }

      const originalStatus = response.status;
      const rayId =
        response.headers.get("cf-ray") ||
        request.headers.get("cf-ray") ||
        "indisponível";
      const cfErrorType = response.headers.get("cf-error-type") || null;

      if (response.body && ctx && typeof ctx.waitUntil === "function") {
        ctx.waitUntil(response.body.cancel().catch(() => {}));
      }

      return buildOutageResponse({
        request,
        url,
        config,
        originalStatus,
        rayId,
        cfErrorType,
        isPreview: false
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(
        JSON.stringify({
          event: "origin_fetch_exception",
          host: url.hostname,
          path: url.pathname,
          error: message
        })
      );

      const lowerMsg = message.toLowerCase();
      const inferredStatus =
        lowerMsg.includes("tunnel") || lowerMsg.includes("dns") ? 530 : 502;

      return buildOutageResponse({
        request,
        url,
        config,
        originalStatus: inferredStatus,
        rayId: request.headers.get("cf-ray") || "indisponível",
        cfErrorType: "worker_fetch_exception",
        isPreview: false
      });
    }
  }
};
