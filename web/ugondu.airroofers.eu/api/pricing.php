<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('X-Content-Type-Options: nosniff');

if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'GET') {
    http_response_code(405);
    echo json_encode(['status' => 'method_not_allowed']);
    exit;
}

$catalogCandidates = [
    '/home/ujomorco/domains/platform-core/config/aerobill_pricing_catalog.json',
    dirname(__DIR__, 3) . '/platform-core/config/aerobill_pricing_catalog.json',
];

$catalogFile = null;
foreach ($catalogCandidates as $candidate) {
    if (is_file($candidate) && is_readable($candidate)) {
        $catalogFile = $candidate;
        break;
    }
}

if ($catalogFile === null) {
    http_response_code(503);
    echo json_encode(['status' => 'unavailable']);
    exit;
}

$decoded = json_decode((string)file_get_contents($catalogFile), true);
$product = is_array($decoded) ? ($decoded['products']['ugondu'] ?? null) : null;
if (!is_array($product) || empty($product['productActive']) || !is_array($product['plans'] ?? null)) {
    http_response_code(503);
    echo json_encode(['status' => 'unavailable']);
    exit;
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

$editions = [];
$seen = [];
foreach ($product['plans'] as $plan) {
    if (!is_array($plan) || empty($plan['active'])) {
        continue;
    }
    if (!empty($plan['customQuote'])) {
        continue;
    }
    $rawEd = strtoupper(trim((string)($plan['edition'] ?? '')));
    $canonical = $editionMap[$rawEd] ?? null;
    if ($canonical === null || isset($seen[$canonical])) {
        continue;
    }
    $currency = strtoupper(trim((string)($plan['currency'] ?? '')));
    if (!preg_match('/^[A-Z]{3}$/', $currency)) {
        continue;
    }
    $monthly = isset($plan['monthlyCents']) && is_numeric($plan['monthlyCents']) ? (int)$plan['monthlyCents'] : null;
    $annual = isset($plan['annualCents']) && is_numeric($plan['annualCents']) ? (int)$plan['annualCents'] : null;
    $intervals = [];
    if (is_array($plan['billingIntervals'] ?? null)) {
        foreach ($plan['billingIntervals'] as $iv) {
            $ivNorm = strtolower(trim((string)$iv));
            if ($ivNorm === 'monthly' || $ivNorm === 'annual') {
                $intervals[] = $ivNorm;
            }
        }
    }
    $seen[$canonical] = true;
    $editions[] = [
        'edition' => $canonical,
        'currency' => $currency,
        'monthlyCents' => $monthly,
        'annualCents' => $annual,
        'billingIntervals' => $intervals,
        'validityDays' => isset($plan['validityDays']) ? (int)$plan['validityDays'] : 30,
        'checkoutPath' => '/api/checkout.php?edition=' . rawurlencode($canonical),
    ];
}

usort($editions, static function (array $a, array $b) use ($rankMap): int {
    return ($rankMap[$a['edition']] ?? 99) <=> ($rankMap[$b['edition']] ?? 99);
});

if ($editions === []) {
    http_response_code(503);
    echo json_encode(['status' => 'unavailable']);
    exit;
}

echo json_encode([
    'status' => 'active',
    'editions' => $editions,
], JSON_UNESCAPED_SLASHES);
