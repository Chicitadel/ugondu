<?php
declare(strict_types=1);

header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

$requestedEdition = strtolower(trim((string)($_GET['edition'] ?? '')));
$interval = strtolower(trim((string)($_GET['interval'] ?? 'month')));
if (!in_array($interval, ['month', 'year', 'annual'], true)) {
    $interval = 'month';
}

$editionMap = [
    'COMMUNITY' => 'community',
    'FREE' => 'community',
    'PROFESSIONAL' => 'professional',
    'STARTER' => 'professional',
    'BUSINESS' => 'business',
    'PRO' => 'business',
    'ENTERPRISE' => 'enterprise',
    'TEAM' => 'enterprise',
    'SOVEREIGN' => 'sovereign',
];
$rankMap = ['community' => 1, 'professional' => 2, 'business' => 3, 'enterprise' => 4, 'sovereign' => 5];

if (!isset($rankMap[$requestedEdition])) {
    http_response_code(400);
    header('Content-Type: text/plain; charset=utf-8');
    echo 'Invalid edition selection.';
    exit;
}

if ($requestedEdition === 'community') {
    header('Location: https://support.airroofers.eu/docs/ugondu/', true, 302);
    exit;
}

$catalogFile = '/home/ujomorco/domains/platform-core/config/aerobill_pricing_catalog.json';
$planId = '';
if (is_file($catalogFile) && is_readable($catalogFile)) {
    $decoded = json_decode((string)file_get_contents($catalogFile), true);
    $plans = $decoded['products']['ugondu']['plans'] ?? [];
    if (is_array($plans)) {
        foreach ($plans as $plan) {
            if (!is_array($plan) || empty($plan['active'])) {
                continue;
            }
            $rawEd = strtoupper(trim((string)($plan['edition'] ?? '')));
            if (($editionMap[$rawEd] ?? '') === $requestedEdition) {
                $planId = trim((string)($plan['planId'] ?? ''));
                break;
            }
        }
    }
}

$query = [
    'product' => 'ugondu',
    'edition' => $requestedEdition,
    'interval' => $interval === 'annual' ? 'year' : $interval,
];
if ($planId !== '') {
    $query['planId'] = $planId;
}

header('Location: https://billing.airroofers.eu/checkout?' . http_build_query($query), true, 302);
exit;
