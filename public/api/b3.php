<?php
/**
 * Proxy simples para o Yahoo Finance (Ibovespa ^BVSP).
 *
 * Por que existe: o Yahoo não envia headers de CORS, então o browser não
 * consegue chamá-lo direto a partir do site estático. Este arquivo roda no
 * servidor (Hostinger suporta PHP), busca os dados e devolve com CORS liberado.
 *
 * Uso: ./api/b3.php?range=10y&interval=1d
 */

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');

// Sanitiza os parâmetros (apenas dígitos e letras minúsculas).
$range = preg_replace('/[^0-9a-z]/', '', $_GET['range'] ?? '10y');
$interval = preg_replace('/[^0-9a-z]/', '', $_GET['interval'] ?? '1d');
if ($range === '') { $range = '10y'; }
if ($interval === '') { $interval = '1d'; }

$symbol = '%5EBVSP'; // ^BVSP
$url = "https://query1.finance.yahoo.com/v8/finance/chart/{$symbol}?range={$range}&interval={$interval}";

$body = false;
$status = 0;

if (function_exists('curl_init')) {
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_FOLLOWLOCATION => true,
        CURLOPT_TIMEOUT => 15,
        CURLOPT_USERAGENT => 'Mozilla/5.0 (compatible; StackSats/1.0)',
    ]);
    $body = curl_exec($ch);
    $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
} else {
    // Fallback caso cURL não esteja disponível.
    $ctx = stream_context_create([
        'http' => [
            'timeout' => 15,
            'header' => "User-Agent: Mozilla/5.0 (compatible; StackSats/1.0)\r\n",
        ],
    ]);
    $body = @file_get_contents($url, false, $ctx);
    $status = $body === false ? 502 : 200;
}

if ($body === false || $status >= 400 || $status === 0) {
    http_response_code($status >= 400 ? $status : 502);
    echo json_encode(['error' => 'Falha ao buscar dados da B3.']);
    exit;
}

http_response_code(200);
echo $body;
