<?php
/**
 * Proxy para o Yahoo Finance (Ibovespa ^BVSP), com cache.
 *
 * Por que existe: o Yahoo não envia headers de CORS, então o browser não
 * consegue chamá-lo direto a partir do site estático. Este arquivo roda no
 * servidor (Hostinger suporta PHP), busca os dados e devolve com CORS liberado.
 *
 * Uso: ./api/b3.php?range=10y&interval=1d
 */

require __DIR__ . '/cache.php';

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

// Sem parâmetro de tempo volátil: a chave é só (range, interval). TTL de 1h.
cache_response('b3', "{$range}|{$interval}", 3600, function () use ($url) {
    return http_fetch($url);
});
