/**
 * Frases exibidas de forma aleatória na tela de indisponibilidade com seu GIF/vídeo associado.
 * O campo `gif` aceita qualquer URL da Giphy (convertida automaticamente para `200.mp4` leve),
 * URLs `https://` externas, caminhos locais `/__outage-gifs/arquivo.mp4` (em `public/__outage-gifs/`)
 * ou `""` para mensagens sem mídia. Para arquivos locais, prefira `.mp4`/`.webm` para manter a página leve.
 */
export const MESSAGES = [
  {
    text: "O servidor decidiu que hoje é sexta-feira. Indo buscar ele no bar",
    gif: "https://media.giphy.com/media/UuzwffmvtBNGjYyEUe/200.mp4"
  },
  {
    text: "Sistema indisponível. Sinta-se à vontade para xingar muito no Twitter.",
    gif: "https://media.giphy.com/media/JIX9t2j0ZTN9S/200.mp4"
  },
  {
    text: "Imagens ao vivo do nosso técnico dialogando com o servidor",
    gif: "https://media.giphy.com/media/Y7XgnPqBCRa4Yw2OPZ/200.mp4"
  },
  {
    text: "Deu ruim. a culpa é nossa, mas a paciência tem que ser sua. Volta mais tarde.",
    gif: "https://media.giphy.com/media/QMHoU66sBXqqLqYvGO/200.mp4"
  },
  {
    text: "Quantos devs são necessários para trocar uma lâmpada? (Pergunta séria)",
    gif: "https://i.giphy.com/nIHzyvEoIjD0DenFZq.webp"
  },
  {
    text: "F no chat, rapaziada",
    gif: "https://media.giphy.com/media/YqfDhuvQnJAUbnEw0n/200.mp4"
  },
  {
    text: "Com grandes servidores vêm grandes quedas de energia.",
    gif: "https://media.giphy.com/media/l36kU80xPf0ojG0Erg/200.mp4"
  },
  {
    text: "A culpa é do estagiário (eu).",
    gif: "https://media.giphy.com/media/5oYgxQKHhEjEk/200.mp4"
  },
  {
    text: "Estamos com alguns problemas...",
    gif: "https://media.giphy.com/media/GOeFqBsdplHseqWctY/200.mp4"
  },
  {
    text: "Ah shit, here we go again",
    gif: "https://media.giphy.com/media/eHlGKpXidqp4IOJ2O0/200.mp4"
  }
];

/**
 * Mapeamento dos cenários de queda conhecidos.
 */
export const SCENARIOS = {
  530: {
    id: "tunnel-1033",
    badge: "ERROR 1033 · TÚNEL OFFLINE",
    displayCode: "1033",
    httpLabel: "HTTP 530",
    title: "Túnel indisponível. Servidor offline",
  },
  500: {
    id: "vm-500",
    badge: "ERRO 500 · VM / SERVIÇO FORA DO AR",
    displayCode: "500",
    httpLabel: "HTTP 500",
    title: "Iniciar servidor"
  },
  502: {
    id: "gateway-502",
    badge: "ERRO 502 · ORIGEM INACESSÍVEL",
    displayCode: "502",
    httpLabel: "HTTP 502",
    title: "Avisa o técmico"
  },
  504: {
    id: "timeout-504",
    badge: "ERRO 504 · TEMPO ESGOTADO",
    displayCode: "504",
    httpLabel: "HTTP 504",
    title: "Servidor perdeu o busão. Timeout"
  }
};

/**
 * Resolve os metadados de exibição para o código HTTP interceptado.
 * @param {number} statusCode
 */
export function resolveScenario(statusCode) {
  const code = Number(statusCode);
  if (Object.prototype.hasOwnProperty.call(SCENARIOS, code)) {
    return SCENARIOS[code];
  }

  const normalized = Number.isFinite(code) && code > 0 ? code : 503;
  return {
    id: "origin-5xx",
    badge: `ERRO ${normalized} · SERVIÇO INDISPONÍVEL`,
    displayCode: String(normalized),
    httpLabel: `HTTP ${normalized}`,
    title: "Nem ideia de o que pode ser. Boa sorte!",
  };
}

/**
 * Sorteia um índice de forma segura usando Web Crypto.
 * @param {number} length
 * @returns {number}
 */
export function pickRandomIndex(length) {
  if (!Number.isInteger(length) || length <= 0) {
    return 0;
  }
  const buffer = new Uint32Array(1);
  crypto.getRandomValues(buffer);
  return buffer[0] % length;
}
