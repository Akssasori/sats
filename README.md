# ₿ StackSats

Calculadora de **DCA (Dollar Cost Averaging)** para criptomoedas — uma versão repaginada e em dark mode premium do [dcabtc.com](https://dcabtc.com/).

Simule quanto você teria acumulado comprando **Bitcoin** ou **Ethereum** aos poucos ao longo do tempo, usando dados históricos reais da [CoinGecko](https://www.coingecko.com/).

![StackSats](./public/og-image.png)

## ✨ Funcionalidades

- 📊 Simulação de DCA com frequência **diária, semanal ou mensal**
- 🪙 Suporte a **Bitcoin (BTC)** e **Ethereum (ETH)**
- 💱 **Moeda em USD ou BRL** (toggle) — cripto cotada em dólar ou real
- 🇧🇷 **Comparação com a B3 e renda fixa** (modo BRL): o mesmo DCA aplicado em
  **Ibovespa**, **CDI** e **Poupança**, nas mesmas datas — descubra onde você
  teria mais dinheiro hoje
- 📈 Gráfico de evolução (carteira vs. total investido) com Recharts
- 💰 Cards animados com count-up: total investido, valor atual, retorno, preço médio e mais
- 🐖 Comparação **DCA vs. guardar em caixa** (dólar/real, sem rendimento)
- 🔗 **Compartilhamento via URL** — os parâmetros vão nos query params e a página recalcula sozinha ao abrir
- 🌑 Design dark mode com identidade Bitcoin, totalmente responsivo (mobile-first)

## 🛠️ Stack

- [React 18](https://react.dev/) + [Vite](https://vitejs.dev/)
- [Recharts](https://recharts.org/) — gráficos
- [Lucide React](https://lucide.dev/) — ícones
- CSS puro com variáveis (sem Tailwind)
- Fontes: **Syne** (display) + **JetBrains Mono** (números) via Google Fonts

## 🚀 Rodando localmente

Pré-requisito: **Node.js 18+**

```bash
# instalar dependências
npm install

# servidor de desenvolvimento (http://localhost:5173)
npm run dev

# build de produção (gera a pasta dist/)
npm run build

# pré-visualizar o build localmente
npm run preview
```

## 🔗 Compartilhamento por URL

A simulação pode ser reproduzida via query params:

```
https://seusite.com/?coin=bitcoin&currency=brl&amount=100&frequency=monthly&start=2020-01-01
```

| Param       | Valores aceitos                      |
| ----------- | ------------------------------------ |
| `coin`      | `bitcoin`, `ethereum`                |
| `currency`  | `usd`, `brl`                         |
| `amount`    | número (na moeda escolhida) por período |
| `frequency` | `daily`, `weekly`, `monthly`         |
| `start`     | data `AAAA-MM-DD` (mínimo 2015-01-01)|

Ao abrir um link com esses parâmetros, o formulário é preenchido e o cálculo roda automaticamente.

## 📡 Fonte de dados

Para a cotação da cripto o app usa duas fontes, nesta ordem:

```
CoinGecko  https://api.coingecko.com/api/v3/coins/{id}/market_chart/range?...&x_cg_demo_api_key={KEY}
CryptoCompare (fallback) https://min-api.cryptocompare.com/data/v2/histoday?fsym={SYM}&tsym={USD|BRL}
```

> ⚠️ **Limite do plano Demo da CoinGecko:** o endpoint `/market_chart/range` só
> entrega histórico dos **últimos 365 dias** (erro `10012` para datas mais
> antigas). Por isso o `useDCACalculator` só chama a CoinGecko quando a data de
> início está **dentro desse período**; para qualquer DCA mais antigo ele vai
> direto para a **CryptoCompare** (`/data/v2/histoday`), gratuita e sem chave,
> com paginação para cobrir todo o intervalo. Em **BRL**, a cotação é buscada
> direto em real (`vs_currency=brl` / `tsym=BRL`).

Ambas as fontes passam por um **proxy PHP** em produção, então qualquer chave
fica no servidor (`public/api/coingecko.php` e `public/api/cryptocompare.php`).
Em desenvolvimento as chamadas são diretas (a CryptoCompare funciona sem chave;
a CoinGecko usa a chave do `.env`).

### 🔑 Chaves de API (escondidas no servidor)

As chaves são **opcionais** e configuradas num único arquivo
`api/config.php` (não versionado):

```php
// public/api/config.php  — copie de config.example.php
return [
    'coingecko_demo_key' => 'CG-xxxxxxxx', // opcional
    'cryptocompare_key'  => '',            // opcional (vazio = sem chave)
];
```

Alternativa: variáveis de ambiente no servidor (`COINGECKO_DEMO_KEY`,
`CRYPTOCOMPARE_KEY`). Em **dev**, as chaves opcionais ficam no `.env`
(`VITE_COINGECKO_DEMO_KEY`, `VITE_CRYPTOCOMPARE_KEY`). Em **produção** o build
**não contém nenhuma chave** — confirmável com `grep -E "CG-|api_key" dist/assets/*.js`.

#### CoinGecko

A chave Demo (gratuita) é opcional. Pegue a sua em
https://www.coingecko.com/en/developers/dashboard. Sem chave o app continua
funcionando (usa só a CryptoCompare). Há **dois lugares** para a chave,
dependendo do ambiente — e em produção ela **nunca entra no bundle**:

**Desenvolvimento (`npm run dev`)** — chamada direta à CoinGecko com a chave do
`.env` (fica só na sua máquina):

```bash
# .env (não versionado — já está no .gitignore)
VITE_COINGECKO_DEMO_KEY=CG-xxxxxxxxxxxxxxxxxxxxxxxx
```

**Produção** — o app chama o proxy **`public/api/coingecko.php`** (copiado para
`dist/api/` no build), que injeta a chave no servidor. A chave fica em
**`api/config.php`** (não versionado):

```php
// public/api/config.php  — copie de config.example.php
return ['coingecko_demo_key' => 'CG-xxxxxxxxxxxxxxxxxxxxxxxx'];
```

Alternativamente, defina a variável de ambiente `COINGECKO_DEMO_KEY` no servidor
(o `config.php` nem é necessário). Como a chamada da CoinGecko só ocorre para
períodos dentro dos últimos 365 dias, e nesse trecho o código usa a chave apenas
no ramo `import.meta.env.DEV`, o **build de produção não contém a chave** —
confirmável com `grep CG- dist/assets/*.js` (não retorna nada).

> 🔒 Mesmo sendo uma chave Demo (baixo risco), o proxy a mantém fora do
> navegador. Para uma chave **paga**, use sempre este caminho (nunca o `.env`,
> que vai para o bundle).

### Benchmarks brasileiros (modo BRL)

Quando a moeda é **BRL**, o app simula o mesmo DCA em três benchmarks:

| Benchmark   | Fonte                                  | Observação |
| ----------- | -------------------------------------- | ---------- |
| **Ibovespa**| Yahoo Finance (`^BVSP`)                | Yahoo **não envia CORS** → ver proxy abaixo |
| **CDI**     | Banco Central — SGS série **12** (diária) | keyless; direto no dev, via `api/bcb.php` em prod |
| **Poupança**| Banco Central — SGS série **195** (mensal)| keyless; direto no dev, via `api/bcb.php` em prod |

O proxy do Yahoo é necessário porque a API dele não permite chamadas diretas do
browser (sem headers de CORS):

- **Desenvolvimento**: o `vite.config.js` tem um proxy em `/api/yahoo` que
  encaminha para o Yahoo Finance (`npm run dev` cuida disso automaticamente).
- **Produção**: o arquivo **`public/api/b3.php`** (copiado para `dist/api/b3.php`
  no build) faz o proxy no servidor. Como a Hostinger roda PHP por padrão, não é
  preciso configurar nada — sem token e sem proxy externo.

Se um benchmark falhar (ex.: instabilidade do Yahoo), os demais continuam
aparecendo normalmente; nada quebra a tela principal.

### ⚡ Cache nos proxies (escala de demanda)

Todos os proxies PHP (`coingecko`, `cryptocompare`, `b3`, `bcb`) compartilham um
helper **`api/cache.php`** que guarda as respostas em disco (`api/cache/`). Como
os dados históricos diários são imutáveis, isso colapsa muitas requisições
idênticas em **uma chamada upstream por janela**, protegendo contra rate limit
quando o tráfego cresce.

- **Normalização por hora**: o front arredonda o parâmetro "até" (`to`/`toTs`)
  para o topo da hora, deixando a URL estável → o cache (servidor, browser e CDN)
  realmente "pega". O "valor atual" fica, no máximo, 1 hora desatualizado.
- **TTL**: **1 hora** para a janela atual; **7 dias** para trechos inteiramente
  no passado (imutáveis — ex.: páginas antigas da paginação da CryptoCompare).
- **Resiliência (`stale-on-error`)**: se a API de origem cair ou bloquear, o proxy
  serve a última cópia em cache em vez de falhar.
- **`X-Cache`**: cada resposta traz o header `HIT` / `MISS` / `STALE` — útil para
  conferir o cache no DevTools.

**Na Hostinger**: o diretório `api/cache/` precisa ser **gravável** pelo PHP
(geralmente já é; se necessário, `chmod 755`/`775`). Os arquivos `.json` ali não
são acessíveis pela web (há um `.htaccess` com `Require all denied`). Para
**limpar o cache**, basta apagar o conteúdo de `api/cache/`. O cache é **só de
produção** (onde há PHP); em desenvolvimento as chamadas são diretas.

> 💡 **Camada extra opcional**: colocar um CDN (ex.: Cloudflare free) na frente
> faz a maioria das requisições nem chegar ao servidor, já que os proxies enviam
> `Cache-Control: public, max-age=3600` e as URLs são estáveis.

## 📦 Deploy na Hostinger

O projeto já está configurado com `base: './'` no `vite.config.js`, então funciona tanto na raiz do domínio quanto em subpastas.

1. Gere o build:

   ```bash
   npm run build
   ```

2. Pegue **o conteúdo** da pasta `dist/` (e não a pasta em si).

3. No **hPanel da Hostinger** → **Gerenciador de Arquivos** → entre em `public_html/`.

4. Faça upload de todo o conteúdo de `dist/` para dentro de `public_html/`
   (ou para a subpasta do domínio/subdomínio desejado). Isso já inclui a pasta
   **`api/b3.php`** (proxy do Ibovespa) — garanta que ela seja enviada. O PHP já
   vem habilitado por padrão na Hostinger; teste abrindo
   `https://seudominio.com/api/b3.php?range=1y&interval=1mo` (deve retornar JSON).

5. Como é uma SPA, adicione um arquivo `.htaccess` em `public_html/` para
   redirecionar as rotas ao `index.html` (necessário se você usar rotas;
   para os query params atuais não é obrigatório, mas não atrapalha):

   ```apache
   <IfModule mod_rewrite.c>
     RewriteEngine On
     RewriteBase /
     RewriteRule ^index\.html$ - [L]
     RewriteCond %{REQUEST_FILENAME} !-f
     RewriteCond %{REQUEST_FILENAME} !-d
     RewriteRule . /index.html [L]
   </IfModule>
   ```

6. Acesse seu domínio — pronto! 🎉

> Dica: para deploy via FTP, use as credenciais de FTP do hPanel e envie o
> conteúdo de `dist/` para `public_html/`.

## 📁 Estrutura

```
public/
  api/
    cache.php             ← helper de cache em disco (compartilhado)
    coingecko.php         ← proxy CoinGecko (esconde a chave) + cache
    cryptocompare.php     ← proxy CryptoCompare (chave opcional) + cache
    b3.php                ← proxy do Ibovespa (Yahoo) + cache
    bcb.php               ← proxy CDI/Poupança (Banco Central) + cache
    config.php            ← chaves do servidor (NÃO versionado)
    config.example.php    ← modelo do config.php
    cache/                ← respostas cacheadas (protegido por .htaccess)
src/
  components/
    Header.jsx
    ConfigForm.jsx
    ResultCards.jsx
    EvolutionChart.jsx
    ComparisonCard.jsx       ← DCA vs. guardar em caixa
    BenchmarkComparison.jsx  ← DCA cripto vs. Ibovespa / CDI / Poupança (BRL)
    ShareButton.jsx
    LoadingSpinner.jsx
  hooks/
    useDCACalculator.js   ← fetch + orquestração (cripto + benchmarks)
  utils/
    formatters.js         ← formatCurrency (USD/BRL), formatDate, formatPercent...
    calculator.js         ← simulação DCA pura (sem API)
    b3.js                 ← busca do Ibovespa (Yahoo via proxy)
    rendaFixa.js          ← CDI/Poupança (Banco Central) + simulação
  App.jsx
  main.jsx
  index.css
index.html
vite.config.js            ← inclui o proxy de dev para o Yahoo
package.json
```

## ⚖️ Aviso

Ferramenta **educacional**. Resultados passados não garantem retornos futuros e isto **não é recomendação de investimento**.

---

Feito com ☕ e ₿.
