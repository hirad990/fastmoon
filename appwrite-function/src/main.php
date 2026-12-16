return function ($context) {
    $method = strtoupper((string)$context->req->method);
    $path = parse_url((string)$context->req->path, PHP_URL_PATH) ?: '/';
    $path = '/' . trim($path, '/');
    if ($method === 'OPTIONS') return $context->res->empty(204);
    if ($method === 'GET' && in_array($path, ['/health', '/v1/health'], true)) {
        return $context->res->json(['data' => ['service' => 'FastMoon Appwrite API', 'status' => 'ok', 'version' => '2.0.0'], 'error' => null]);
    }
    return $context->res->json(['data' => null, 'error' => ['message' => 'FastMoon API migration is being finalized.']], 503);
};
