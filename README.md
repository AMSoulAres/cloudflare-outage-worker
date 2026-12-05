# Cloudflare Outage Worker (Error 1033 & Erro 500)

Worker leve e sem etapa de build (pure ES Modules) para **substituir as telas padrão da Cloudflare no plano Free** quando o túnel cai (**Error 1033 / HTTP `530`**) ou quando o túnel está conectado mas a VM/serviço interno caiu (**HTTP `500`**, `502`, `503`, `504` e `520`–`526`).

Visual dark minimalista com cores quentes, código do erro em destaque, título do cenário, mensagens humoradas rotativas e botão para alternar desculpas.

---

## Como funciona na prática

1. Toda requisição saudável (`200`, `302`, streams do Jellyfin/Nextcloud, WebSockets) passa direto pelo Worker sem buffering nem alteração.
2. Quando a Cloudflare devolve `530` (Error 1033 do Tunnel), `500` (VM/serviço caiu), `502`, `503`, `504` ou `520`–`526` — ou se o `fetch` para a origem falhar — o Worker intercepta a resposta e entrega a página personalizada.
3. Por padrão, a página personalizada responde com **HTTP `503`** e `Cache-Control: no-store, no-cache, must-revalidate, max-age=0`:
   - Navegadores não fazem cache da tela de erro.
   - Seu monitoramento externo (GitHub Actions + `cron-job.org` + Discord checando `status != 200 && status != 302`) continua detectando a queda normalmente!

---

## Estrutura do projeto

- `wrangler.jsonc` — configuração do Worker, variáveis padrão (`vars`) e observabilidade (`logs` e `traces`).
- `package.json` — scripts (`dev`, `deploy`, `tail`) e `wrangler` como `devDependency` para o deploy automático na Cloudflare.
- `src/index.js` — handler principal (`fetch`), modo preview, pass-through de WebSockets e tratamento explícito de erros.
- `src/messages.js` — lista de frases humoradas com seu GIF associado e textos de cada cenário (`1033`, `500`, `502`, `504`).
- `src/gifs.js` — sanitização e normalização dos GIFs vinculados às mensagens (URLs `https://` ou assets locais).
- `src/template.js` — HTML/CSS/JS autocontido (zero CDNs ou fontes externas) em dark mode quente.
- `public/__outage-gifs/` — pasta de assets estáticos hospedados pelo próprio Worker para GIFs personalizados locais.
- `preview/index.html` — página para testar visualmente no navegador local antes de subir.

---

## Passo a passo: subir no GitHub e importar na Cloudflare (Plano Free)

### 1. Enviar para um repositório no GitHub

Dentro da pasta do projeto:

```bash
git add .
git commit -m "feat: página personalizada de erro 1033 e 500 para Cloudflare Worker"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPO.git
git push -u origin main
```

### 2. Importar o repositório no Cloudflare Workers Builds

1. Acesse o **Cloudflare Dashboard** → **Workers & Pages**.
2. Clique em **Create** → **Import a repository** (conecte sua conta do GitHub e selecione o repositório).
3. Nas configurações de build:
   - **Project / Worker name:** `homelab-error-page` *(precisa ser exatamente igual ao campo `"name"` no `wrangler.jsonc`)*.
   - **Build command:** deixe **em branco** (não precisa de build).
   - **Deploy command:** `npx wrangler deploy`
4. Clique em **Save and Deploy**.

### 3. Testar no subdomínio `*.workers.dev`

Assim que o deploy terminar, abra a URL gerada pela Cloudflare (ex.: `https://homelab-error-page.seu-subdominio.workers.dev`).

O modo preview ativa automaticamente em `*.workers.dev` e também via parâmetro de URL:
- `?preview_error=1033` — simula o **Error 1033 / HTTP 530** (túnel offline)
- `?preview_error=500` — simula o **Erro 500** (túnel ativo, VM/serviço fora do ar)
- `?preview_error=502` — simula o **Erro 502** (origem inacessível)
- `?preview_error=504` — simula o **Erro 504** (tempo esgotado)

### 4. Vincular ao seu domínio real (Rotas)

1. No Dashboard da Cloudflare, abra o Worker `homelab-error-page`.
2. Vá em **Settings** → **Domains & Routes** → **Add** → **Route**.
3. Adicione a rota dos serviços que quer proteger, por exemplo:
   - `*.soulares.com.br/*` (cobre todos os subdomínios), **ou**
   - `jellyfin.soulares.com.br/*` (apenas um serviço específico).
4. Selecione a zona DNS correspondente e salve.

> **Importante:** Quando o Worker estiver ativo na rota do domínio, o parâmetro `?preview_error=...` ainda funciona se `ENABLE_PREVIEW` estiver `"true"`. Se quiser desativar o preview em produção, altere `ENABLE_PREVIEW` para `"false"` em `wrangler.jsonc` ou nas variáveis do painel da Cloudflare.

---

## Variáveis configuráveis (`wrangler.jsonc` → `vars`)

Você pode editar diretamente no `wrangler.jsonc` ou em **Worker → Settings → Variables and Secrets** no painel da Cloudflare:

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `SITE_NAME` | `"Homelab"` | Nome exibido no `<title>` da página. |
| `INTERCEPT_STATUSES` | `"500,502,503,504,520,521,522,523,524,525,526,530"` | Lista de códigos HTTP interceptados pelo Worker. |
| `RESPONSE_STATUS` | `"503"` | `"503"` força HTTP 503 em todas as quedas (recomendado para monitores). `"preserve"` mantém `500`, `502`, `503` e `504` originais e mapeia `530`/`52x` para `503`. |
| `ENABLE_PREVIEW` | `"true"` | Permite pré-visualização via `?preview_error=...` e no domínio `*.workers.dev`. |
| `ENABLE_GIFS` | `"true"` | Exibe o GIF associado a cada mensagem (`"false"` oculta os GIFs mantendo apenas os textos). |

---

## Como adicionar ou editar mensagens e GIFs

- **Mensagens e mídias associadas:** edite o array `MESSAGES` em [`src/messages.js`](src/messages.js). Cada item possui `{ text, gif }` (e opcionalmente `gifAlt`), exibindo sempre a mídia correspondente à frase sorteada ou selecionada ao clicar em **Outra desculpa**.
- **Otimização automática da Giphy:** qualquer link da Giphy colado no campo `gif` (mesmo `giphy.gif`) é convertido automaticamente para `.mp4` leve (`200.mp4`, reproduzido em `<video autoplay loop muted playsinline>` com fallback para `200.webp`) para evitar alto consumo de RAM no navegador.
- **Usar mídia externa ou personalizada local (sem depender do homelab):** coloque qualquer URL `https://...` no campo `gif` (ou `""` se não quiser mídia naquela frase). Para arquivos próprios, salve em `public/__outage-gifs/` (ex.: `public/__outage-gifs/meu-meme.mp4`) e use `"/__outage-gifs/meu-meme.mp4"` no campo `gif` — prefira `.mp4` ou `.webm` em vez de `.gif` para manter a página leve.

Cada push na branch `main` dispara um novo deploy automático pelo Workers Builds.

---

## Preview local (sem precisar de Node.js)

Você pode visualizar a página localmente usando Python:

```bash
python -m http.server 8787
```

Depois abra `http://127.0.0.1:8787/preview/index.html?preview_error=1033` no navegador.
