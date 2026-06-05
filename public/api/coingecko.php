<?php
/**
 * Proxy para a CoinGecko que esconde a chave Demo e cacheia as respostas.
 *
 * Por que existe: o site é estático, então qualquer chave embutida no bundle
 * JavaScript ficaria visível no navegador. Este arquivo roda no servidor
 * (Hostinger suporta PHP), injeta a chave server-side e devolve a resposta da
 * CoinGecko com CORS liberado. A chave nunca chega ao browser.
 *
 * A chave é lida (nesta ordem):
 *   1. variável de ambiente COINGECKO_DEMO_KEY
 *   2. arquivo ./config.php (não versionado) que retorna
 *      ['coingecko_demo_key' => 'CG-...']
 *
 * Uso: ./api/coingecko.php?id=bitcoin&vs_currency=usd&from=...&to=...
 */

require __DIR__ . '/cache.php';

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');

// --- Chave (nunca vai para o browser) ---------------------------------------
$key = getenv('COINGECKO_DEMO_KEY') ?: '';
if ($key === '' && is_file(__DIR__ . '/config.php')) {
    $cfg = include __DIR__ . '/config.php';
    if (is_array($cfg) && !empty($cfg['coingecko_demo_key'])) {
        $key = $cfg['coingecko_demo_key'];
    }
}

// --- Sanitiza os parâmetros -------------------------------------------------
$id = preg_replace('/[^a-z]/', '', $_GET['id'] ?? 'bitcoin');
if (!in_array($id, ['bitcoin', 'ethereum'], true)) { $id = 'bitcoin'; }

$vs = preg_replace('/[^a-z]/', '', $_GET['vs_currency'] ?? 'usd');
if (!in_array($vs, ['usd', 'brl'], true)) { $vs = 'usd'; }

$from = (int) ($_GET['from'] ?? 0);
$to = (int) ($_GET['to'] ?? 0);
if ($from <= 0 || $to <= 0 || $to <= $from) {
    http_response_code(400);
    echo json_encode(['error' => 'Parâmetros inválidos.']);
    exit;
}

// Normaliza o "até" para o topo da hora — colapsa requisições da mesma hora na
// mesma chave de cache (e estabiliza a URL para cache de browser/CDN).
$to = $to - ($to % 3600);

// TTL "historical-aware": janela inteiramente no passado é imutável → TTL longo.
$ttl = ($to < time() - 2 * 3600) ? 7 * 24 * 3600 : 3600;

// --- Monta a URL final ------------------------------------------------------
$url = "https://api.coingecko.com/api/v3/coins/{$id}/market_chart/range"
     . "?vs_currency={$vs}&from={$from}&to={$to}";
if ($key !== '') {
    $url .= '&x_cg_demo_api_key=' . urlencode($key);
}

// --- Cache + busca ----------------------------------------------------------
cache_response('cg', "{$id}|{$vs}|{$from}|{$to}", $ttl, function () use ($url) {
    return http_fetch($url);
});
