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

O app tenta primeiro a API pública da **CoinGecko** (sem chave):

```
https://api.coingecko.com/api/v3/coins/{id}/market_chart/range?vs_currency=usd&from={unix}&to={unix}
```

> ⚠️ Desde mudanças recentes de política, esse endpoint da CoinGecko passou a
> exigir uma chave em muitos casos (HTTP 401) e tem rate limit agressivo. Por
> isso, o `useDCACalculator` faz **fallback automático e transparente** para a
> **CryptoCompare** (`/data/v2/histoday`), que é gratuita e sem chave, com
> paginação para cobrir todo o período escolhido. Você não precisa configurar
> nada — se quiser usar a CoinGecko com sua própria chave, basta adicionar o
> header `x-cg-demo-api-key` em `fetchFromCoinGecko`. Em **BRL**, a cotação da
> cripto é buscada direto em real (`vs_currency=brl` / `tsym=BRL`).

### Benchmarks brasileiros (modo BRL)

Quando a moeda é **BRL**, o app simula o mesmo DCA em três benchmarks:

| Benchmark   | Fonte                                  | Observação |
| ----------- | -------------------------------------- | ---------- |
| **Ibovespa**| Yahoo Finance (`^BVSP`)                | Yahoo **não envia CORS** → ver proxy abaixo |
| **CDI**     | Banco Central — SGS série **12** (diária) | keyless, com CORS — chamado direto do browser |
| **Poupança**| Banco Central — SGS série **195** (mensal)| keyless, com CORS — uma taxa por mês |

O proxy do Yahoo é necessário porque a API dele não permite chamadas diretas do
browser (sem headers de CORS):

- **Desenvolvimento**: o `vite.config.js` tem um proxy em `/api/yahoo` que
  encaminha para o Yahoo Finance (`npm run dev` cuida disso automaticamente).
- **Produção**: o arquivo **`public/api/b3.php`** (copiado para `dist/api/b3.php`
  no build) faz o proxy no servidor. Como a Hostinger roda PHP por padrão, não é
  preciso configurar nada — sem token e sem proxy externo.

Se um benchmark falhar (ex.: instabilidade do Yahoo), os demais continuam
aparecendo normalmente; nada quebra a tela principal.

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
    b3.php                ← proxy PHP do Ibovespa (Yahoo) em produção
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
