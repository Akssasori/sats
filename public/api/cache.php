<?php
/**
 * Helper de cache em disco compartilhado pelos proxies (coingecko, cryptocompare,
 * b3, bcb). Objetivo: quando a demanda cresce, várias requisições idênticas
 * (mesma série histórica) viram UMA chamada upstream por janela de TTL.
 *
 * Princípios:
 *   - fail-open: qualquer problema com o cache NUNCA quebra a resposta — apenas
 *     segue buscando upstream normalmente.
 *   - stale-on-error: se o upstream falhar mas houver uma cópia (mesmo expirada),
 *     ela é servida (resiliência contra rate limit / instabilidade).
 *   - gravação atômica (arquivo temporário + rename) para não servir lixo parcial.
 */

/**
 * Garante o diretório de cache. Retorna o caminho ou null se não for possível
 * escrever (nesse caso o chamador simplesmente não usa cache).
 */
function cache_dir() {
    $dir = __DIR__ . '/cache';
    if (is_dir($dir)) {
        return is_writable($dir) ? $dir : null;
    }
    // @ para não emitir warning; falha vira "sem cache".
    if (@mkdir($dir, 0775, true) && is_writable($dir)) {
        return $dir;
    }
    return is_dir($dir) && is_writable($dir) ? $dir : null;
}

/**
 * Lê uma entrada de cache. Retorna ['body'=>..., 'age'=>segundos] ou null.
 */
function cache_read($file) {
    if (!is_file($file)) {
        return null;
    }
    $body = @file_get_contents($file);
    if ($body === false) {
        return null;
    }
    return ['body' => $body, 'age' => time() - (int) @filemtime($file)];
}

/** Grava de forma atômica (tmp + rename). Silencioso em caso de falha. */
function cache_write($file, $body) {
    $dir = dirname($file);
    $tmp = @tempnam($dir, 'tmp_');
    if ($tmp === false) {
        return;
    }
    if (@file_put_contents($tmp, $body) !== false) {
        @rename($tmp, $file);
    } else {
        @unlink($tmp);
    }
}

/**
 * Orquestra cache + busca. Imprime a resposta e ENCERRA o script.
 *
 * @param string   $prefix  prefixo do arquivo (ex.: 'cg', 'cc', 'b3', 'bcb')
 * @param string   $key     chave lógica (já normalizada) para o md5
 * @param int      $ttl     validade em segundos
 * @param callable $fetch   function(): array — retorna [int $status, string|false $body]
 */
function cache_response($prefix, $key, $ttl, callable $fetch) {
    $dir = cache_dir();
    $file = $dir ? "{$dir}/{$prefix}_" . md5($key) . '.json' : null;

    // 1) HIT — cópia fresca.
    if ($file) {
        $hit = cache_read($file);
        if ($hit && $hit['age'] <= $ttl) {
            header('X-Cache: HIT');
            http_response_code(200);
            echo $hit['body'];
            exit;
        }
    }

    // 2) MISS — busca upstream.
    [$status, $body] = $fetch();
    $ok = ($body !== false && $status >= 200 && $status < 300);

    if ($ok) {
        if ($file) {
            cache_write($file, $body);
        }
        header('X-Cache: MISS');
        http_response_code(200);
        echo $body;
        exit;
    }

    // 3) STALE-on-error — upstream falhou; serve cópia antiga se existir.
    if ($file) {
        $stale = cache_read($file);
        if ($stale) {
            header('X-Cache: STALE');
            http_response_code(200);
            echo $stale['body'];
            exit;
        }
    }

    // 4) Sem cache e upstream falhou.
    http_response_code($status >= 400 ? $status : 502);
    header('X-Cache: ERROR');
    echo json_encode(['error' => 'Falha ao buscar dados upstream.']);
    exit;
}

/**
 * Helper de fetch via cURL (com fallback para file_get_contents).
 * Retorna [int $status, string|false $body].
 *
 * @param string   $url
 * @param string[] $headers  cabeçalhos extras (ex.: User-Agent, authorization)
 */
function http_fetch($url, array $headers = []) {
    $defaultHeaders = ['User-Agent: Mozilla/5.0 (compatible; StackSats/1.0)'];
    $allHeaders = array_merge($defaultHeaders, $headers);

    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_HTTPHEADER => $allHeaders,
        ]);
        $body = curl_exec($ch);
        $status = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return [$status, $body];
    }

    $ctx = stream_context_create([
        'http' => [
            'timeout' => 15,
            'header' => implode("\r\n", $allHeaders) . "\r\n",
            'ignore_errors' => true,
        ],
    ]);
    $body = @file_get_contents($url, false, $ctx);
    $status = $body === false ? 502 : 200;
    return [$status, $body];
}
