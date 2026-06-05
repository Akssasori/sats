<?php
/**
 * Proxy para o Banco Central (SGS) — séries de renda fixa (CDI=12, Poupança=195),
 * com cache. O BCB já envia CORS, mas o proxy é usado em produção para cachear e
 * reduzir chamadas quando a demanda cresce.
 *
 * Uso: ./api/bcb.php?code=12&dataInicial=01/01/2020&dataFinal=05/06/2026
 */

require __DIR__ . '/cache.php';

header('Access-Control-Allow-Origin: *');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: public, max-age=3600');

// --- Sanitiza os parâmetros -------------------------------------------------
$code = (int) ($_GET['code'] ?? 0);
if (!in_array($code, [12, 195], true)) { // só as séries que o app usa
    http_response_code(400);
    echo json_encode(['error' => 'Série não permitida.']);
    exit;
}

// Datas no formato dd/mm/aaaa (mantém apenas dígitos e barras).
$di = preg_replace('#[^0-9/]#', '', $_GET['dataInicial'] ?? '');
$df = preg_replace('#[^0-9/]#', '', $_GET['dataFinal'] ?? '');
if (!preg_match('#^\d{2}/\d{2}/\d{4}$#', $di) || !preg_match('#^\d{2}/\d{2}/\d{4}$#', $df)) {
    http_response_code(400);
    echo json_encode(['error' => 'Datas inválidas.']);
    exit;
}

$url = "https://api.bcb.gov.br/dados/serie/bcdados.sgs.{$code}/dados"
     . "?formato=json&dataInicial={$di}&dataFinal={$df}";

// dataFinal é dia-granular → a chave já é estável dentro do dia. TTL de 1h.
cache_response('bcb', "{$code}|{$di}|{$df}", 3600, function () use ($url) {
    return http_fetch($url);
});
