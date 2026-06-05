<?php
/**
 * Proxy para a CryptoCompare (histoday) com chave opcional escondida e cache.
 *
 * A CryptoCompare funciona sem chave (limites menores). Quando uma chave é
 * configurada, este proxy a envia pelo header `authorization: Apikey ...`,
 * server-side, de modo que ela nunca aparece no bundle do navegador.
 *
 * A chave é lida (nesta ordem):
 *   1. variável de ambiente CRYPTOCOMPARE_KEY
 *   2. arquivo ./config.php (não versionado) que retorna
 *      ['cryptocompare_key' => '...']
 *
 * Uso: ./api/cryptocompare.php?fsym=BTC&tsym=USD&limit=2000&toTs=...
 */

require __DIR__ . '/cache.php';

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');

// --- Chave (nunca vai para o browser) ---------------------------------------
$key = getenv('CRYPTOCOMPARE_KEY') ?: '';
if ($key === '' && is_file(__DIR__ . '/config.php')) {
    $cfg = include __DIR__ . '/config.php';
    if (is_array($cfg) && !empty($cfg['cryptocompare_key'])) {
        $key = $cfg['cryptocompare_key'];
    }
}

// --- Sanitiza os parâmetros -------------------------------------------------
$fsym = preg_replace('/[^A-Z]/', '', strtoupper($_GET['fsym'] ?? 'BTC'));
if (!in_array($fsym, ['BTC', 'ETH'], true)) { $fsym = 'BTC'; }

$tsym = preg_replace('/[^A-Z]/', '', strtoupper($_GET['tsym'] ?? 'USD'));
if (!in_array($tsym, ['USD', 'BRL'], true)) { $tsym = 'USD'; }

$limit = (int) ($_GET['limit'] ?? 2000);
if ($limit < 1) { $limit = 1; }
if ($limit > 2000) { $limit = 2000; } // teto da CryptoCompare

$toTs = (int) ($_GET['toTs'] ?? 0); // 0 = "agora"

// Normaliza o "até" para o topo da hora (mesma lógica do coingecko.php).
if ($toTs > 0) {
    $toTs = $toTs - ($toTs % 3600);
}

// TTL "historical-aware": páginas antigas (toTs no passado) são imutáveis.
$ttl = ($toTs > 0 && $toTs < time() - 2 * 3600) ? 7 * 24 * 3600 : 3600;

// --- Monta a URL final ------------------------------------------------------
$url = "https://min-api.cryptocompare.com/data/v2/histoday"
     . "?fsym={$fsym}&tsym={$tsym}&limit={$limit}";
if ($toTs > 0) {
    $url .= "&toTs={$toTs}";
}

$headers = [];
if ($key !== '') {
    $headers[] = 'authorization: Apikey ' . $key;
}

// --- Cache + busca ----------------------------------------------------------
cache_response('cc', "{$fsym}|{$tsym}|{$limit}|{$toTs}", $ttl, function () use ($url, $headers) {
    return http_fetch($url, $headers);
});
