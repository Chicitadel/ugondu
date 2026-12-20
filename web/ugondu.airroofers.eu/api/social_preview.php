<?php
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Device-Locale-Deterministic Social Preview & SEO Renderer
 * File           : web/ugondu.airroofers.eu/api/social_preview.php
 * Version        : 1.1.0
 * Author         : Ignatus Chika Ujomor <systems@airroofers.eu>
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-20
 * Last Modified  : 2026-12-20
 * Classification : ENTERPRISE | PUBLIC
 * Standards      : ISO 27001, SOC 2, OWASP ASVS, RFC 9110
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
declare(strict_types=1);

header('Vary: Accept-Language, Cookie');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: SAMEORIGIN');
header('Referrer-Policy: strict-origin-when-cross-origin');

const UGONDU_SUPPORTED_LOCALES = ['en', 'fr', 'de', 'es', 'it', 'ar'];
const UGONDU_OG_LOCALE_MAP = [
    'en' => 'en_US',
    'fr' => 'fr_FR',
    'de' => 'de_DE',
    'es' => 'es_ES',
    'it' => 'it_IT',
    'ar' => 'ar_AR',
];

/**
 * Resolves the visitor or social crawler locale deterministically:
 * 1. Explicit ?lang= query parameter
 * 2. User preference cookie (ugondu_lang or ar_user_lang)
 * 3. RFC 9110 weighted Accept-Language header
 * 4. Fallback 'en'
 *
 * @return array{locale: string, explicit_query: bool}
 */
function ugondu_resolve_locale(): array
{
    $q = strtolower(trim((string)($_GET['lang'] ?? '')));
    if ($q !== '' && in_array($q, UGONDU_SUPPORTED_LOCALES, true)) {
        return ['locale' => $q, 'explicit_query' => true];
    }

    foreach (['ugondu_lang', 'ar_user_lang'] as $cookieName) {
        $c = strtolower(trim((string)($_COOKIE[$cookieName] ?? '')));
        if ($c !== '' && in_array($c, UGONDU_SUPPORTED_LOCALES, true)) {
            return ['locale' => $c, 'explicit_query' => false];
        }
    }

    $accept = strtolower(trim((string)($_SERVER['HTTP_ACCEPT_LANGUAGE'] ?? '')));
    if ($accept !== '') {
        $langs = [];
        $order = 0;
        foreach (explode(',', $accept) as $part) {
            $segs = explode(';', trim($part));
            $tag = trim((string)($segs[0] ?? ''));
            if ($tag === '' || $tag === '*') {
                continue;
            }
            $weight = 1.0;
            foreach (array_slice($segs, 1) as $s) {
                if (preg_match('/^q\s*=\s*([0-9]+(?:\.[0-9]+)?)$/', trim($s), $m)) {
                    $weight = (float)$m[1];
                }
            }
            if ($weight <= 0.0) {
                continue;
            }
            $primary = explode('-', $tag)[0];
            $langs[] = ['primary' => $primary, 'q' => $weight, 'order' => $order++];
        }
        usort($langs, static function (array $a, array $b): int {
            if (abs($b['q'] - $a['q']) > 0.0001) {
                return $b['q'] <=> $a['q'];
            }
            return $a['order'] <=> $b['order'];
        });
        foreach ($langs as $item) {
            if (in_array($item['primary'], UGONDU_SUPPORTED_LOCALES, true)) {
                return ['locale' => $item['primary'], 'explicit_query' => false];
            }
        }
    }

    return ['locale' => 'en', 'explicit_query' => false];
}

function ugondu_sanitize_seed(?string $rawSeed): string
{
    $clean = preg_replace('/[^a-zA-Z0-9_-]/', '', trim((string)$rawSeed)) ?? '';
    return substr($clean, 0, 24);
}

function ugondu_social_slogan(string $lang, string $seed): string
{
    $slogans = [
        'en' => [
            'Deploy calmly, migrate safely, and recover any live website without sleepless nights.',
            'Your hard work deserves a deployment engine that checks every permission before touching production.',
            'From shared hosting to multi-cloud: upload, fix, migrate, and restore servers with confidence.',
            'Zero-surprise website deployment, instant rollback, and clean server recovery in one command.',
            'Built for builders who want every release, host migration, and server repair to succeed cleanly.',
            'Ship websites across DirectAdmin, cPanel, VPS, AWS, Google Cloud, and Azure with total peace of mind.',
        ],
        'fr' => [
            'Déployez sereinement, migrez sans stress et restaurez tout site web en production en toute confiance.',
            'Votre travail mérite un moteur de déploiement qui vérifie chaque permission avant de toucher au serveur.',
            'De l’hébergement mutualisé au multi-cloud : publiez, réparez, migrez et restaurez vos serveurs simplement.',
            'Déploiement web sans mauvaise surprise, retour arrière atomique et réparation serveur en une commande.',
            'Conçu pour les équipes qui veulent réussir chaque mise en ligne, migration d’hôte et restauration.',
            'Publiez vos sites sur DirectAdmin, cPanel, VPS, AWS, Google Cloud et Azure l’esprit tranquille.',
        ],
        'de' => [
            'Websites ruhig bereitstellen, sicher migrieren und Live-Server jederzeit zuverlässig wiederherstellen.',
            'Von Shared Hosting bis Multi-Cloud: Upload, Server-Reparatur, Migration und atomarer Rollback.',
            'Bereitstellungen ohne Überraschungen auf DirectAdmin, cPanel, VPS, AWS, Google Cloud und Azure.',
        ],
        'es' => [
            'Despliegue con tranquilidad, migre sin riesgos y recupere cualquier sitio web o servidor en minutos.',
            'Desde hosting compartido hasta multi-nube: subida web, reparación de servidores y reversión atómica.',
            'Publicación web sin sorpresas en DirectAdmin, cPanel, VPS, AWS, Google Cloud y Azure.',
        ],
        'it' => [
            'Distribuisci con serenità, migra in sicurezza e ripristina qualsiasi sito web o server senza stress.',
            'Dal shared hosting al multi-cloud: caricamento siti, riparazione server, migrazione e rollback atomico.',
            'Rilasci web senza sorprese su DirectAdmin, cPanel, VPS, AWS, Google Cloud e Azure.',
        ],
        'ar' => [
            'انشر مواقعك بثقة، وانقل استضافتك بأمان، واستعد أي خادم أو موقع مباشر بدون مفاجآت.',
            'من الاستضافة المشتركة إلى السحابة المتعددة: رفع المواقع وإصلاح الخوادم والتراجع الذري الفوري.',
        ],
    ];
    $list = $slogans[$lang] ?? $slogans['en'];
    $key = ($seed !== '' ? $seed : 'ugondu-home') . '|ugondu|' . $lang;
    $idx = abs(crc32($key)) % count($list);
    return $list[$idx];
}

function ugondu_localized_copy(string $lang): array
{
    $copy = [
        'en' => [
            'title' => 'Ugondu (v1.0.0) — Universal Website Deployment, Hosting Migration & Server Recovery | Air Roofers',
            'summary' => 'Universal website upload, deployment, DevOps automation, host-to-host migration, drift repair, and instant rollback across DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure, and Kubernetes.',
            'keywords' => 'Ugondu, Air Roofers, website upload, website deployment, web hosting deployment, DevOps automation, server fix, website recovery, website restoration, host migration, cPanel deployment, DirectAdmin deployment, VPS deployment, AWS deployment, Google Cloud, Azure, Kubernetes, atomic rollback',
        ],
        'fr' => [
            'title' => 'Ugondu (v1.0.0) — Déploiement Web Universel, Migration d’Hébergement & Restauration Serveur | Air Roofers',
            'summary' => 'Mise en ligne de sites web, automatisation DevOps, migration entre hébergeurs, réparation serveur et retour arrière atomique sur DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure et Kubernetes.',
            'keywords' => 'Ugondu, Air Roofers, déploiement site web, mise en ligne site, hébergement web, automatisation DevOps, réparation serveur, restauration site web, récupération serveur, migration hébergeur, cPanel, DirectAdmin, VPS, AWS, Google Cloud, Azure, Kubernetes',
        ],
        'de' => [
            'title' => 'Ugondu (v1.0.0) — Universelle Website-Bereitstellung, Hosting-Migration & Server-Wiederherstellung | Air Roofers',
            'summary' => 'Website-Upload, DevOps-Automatisierung, Host-zu-Host-Migration, Server-Reparatur und atomarer Rollback für DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure und Kubernetes.',
            'keywords' => 'Ugondu, Air Roofers, Website Deployment, Webhosting Migration, DevOps Automatisierung, Server Reparatur, Website Wiederherstellung, DirectAdmin, cPanel, VPS, AWS, Azure, Kubernetes',
        ],
        'es' => [
            'title' => 'Ugondu (v1.0.0) — Despliegue Web Universal, Migración de Hosting y Recuperación de Servidores | Air Roofers',
            'summary' => 'Subida y despliegue de sitios web, automatización DevOps, migración entre servidores, reparación y restauración instantánea en DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure y Kubernetes.',
            'keywords' => 'Ugondu, Air Roofers, despliegue web, subir sitio web, migración de hosting, automatización DevOps, reparación de servidor, recuperación web, DirectAdmin, cPanel, VPS, AWS, Azure, Kubernetes',
        ],
        'it' => [
            'title' => 'Ugondu (v1.0.0) — Distribuzione Web Universale, Migrazione Hosting e Ripristino Server | Air Roofers',
            'summary' => 'Caricamento e distribuzione siti web, automazione DevOps, migrazione tra host, riparazione server e rollback atomico su DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure e Kubernetes.',
            'keywords' => 'Ugondu, Air Roofers, distribuzione sito web, migrazione hosting, automazione DevOps, riparazione server, ripristino sito web, DirectAdmin, cPanel, VPS, AWS, Azure, Kubernetes',
        ],
        'ar' => [
            'title' => 'Ugondu (v1.0.0) — منصة نشر المواقع ونقل الاستضافة واستعادة الخوادم | Air Roofers',
            'summary' => 'رفع ونشر المواقع وأتمتة DevOps ونقل الاستضافة وإصلاح واستعادة الخوادم والتراجع الفوري عبر DirectAdmin وcPanel وVPS وAWS وGoogle Cloud وAzure وKubernetes.',
            'keywords' => 'Ugondu, Air Roofers, نشر المواقع, رفع موقع, نقل الاستضافة, إصلاح الخادم, استعادة الموقع, DevOps, DirectAdmin, cPanel, VPS, AWS, Azure, Kubernetes',
        ],
    ];
    return $copy[$lang] ?? $copy['en'];
}

$e = static fn(string $s): string => htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

if (!empty($_GET['not_found'])) {
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store, private');
    header('X-Robots-Tag: noindex, nofollow');
    echo '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<meta name="robots" content="noindex, nofollow"><title>404 Not Found — Ugondu | Air Roofers</title>'
        . '<link rel="icon" type="image/png" href="https://airroofers.eu/static/brands/mandatag/logo.png">'
        . '<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#060b16;color:#f8fafc;font:16px/1.6 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px}'
        . 'main{max-width:520px;background:#0c1527;border:1px solid #1e3152;border-radius:16px;padding:32px;text-align:center}'
        . 'a{display:inline-block;margin-top:16px;padding:10px 18px;border-radius:10px;background:#f5ae04;color:#06101f;font-weight:700;text-decoration:none}</style></head>'
        . '<body><main><h1>404 — Page Not Found</h1><p>The requested Ugondu resource does not exist on this gateway.</p>'
        . '<a href="https://ugondu.airroofers.eu/">Return to Ugondu Gateway</a></main></body></html>';
    exit;
}

$root = dirname(__DIR__);
$indexFile = $root . '/index.html';
$html = is_file($indexFile) ? file_get_contents($indexFile) : false;
if ($html === false) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=utf-8');
    exit('Ugondu gateway temporarily unavailable.');
}

$resolved = ugondu_resolve_locale();
$lang = $resolved['locale'];
$explicitQueryLang = $resolved['explicit_query'];
$rawSeed = ugondu_sanitize_seed((string)($_GET['s'] ?? $_GET['v'] ?? $_GET['seed'] ?? ''));
$hasExplicitSeed = $rawSeed !== '';
$effectiveSeed = $hasExplicitSeed ? $rawSeed : substr(hash('crc32b', 'ugondu-v1-' . gmdate('Y-m-d')), 0, 8);

$slogan = ugondu_social_slogan($lang, $hasExplicitSeed ? $rawSeed : '');
$copy = ugondu_localized_copy($lang);
$title = $copy['title'];
$desc = $slogan . ' ' . $copy['summary'];

$baseUrl = 'https://ugondu.airroofers.eu';
$canonUrl = $explicitQueryLang && $lang !== 'en'
    ? $baseUrl . '/?lang=' . rawurlencode($lang)
    : $baseUrl . '/';
$shareNeutralUrl = $baseUrl . '/?s=' . rawurlencode($effectiveSeed);

$ogImg = ($hasExplicitSeed || $lang !== 'en')
    ? 'https://airroofers.eu/og-card/ugondu.png?lang=' . rawurlencode($lang) . '&s=' . rawurlencode($effectiveSeed)
    : 'https://airroofers.eu/assets/blog/ugondu-og-card.png';

$ogLocale = UGONDU_OG_LOCALE_MAP[$lang] ?? 'en_US';
$alternateOgTags = [];
foreach (UGONDU_OG_LOCALE_MAP as $code => $ogCode) {
    if ($code !== $lang) {
        $alternateOgTags[] = '<meta property="og:locale:alternate" content="' . $e($ogCode) . '">';
    }
}

$hreflangTags = [
    '<link rel="alternate" hreflang="en" href="https://ugondu.airroofers.eu/">',
    '<link rel="alternate" hreflang="fr" href="https://ugondu.airroofers.eu/?lang=fr">',
    '<link rel="alternate" hreflang="de" href="https://ugondu.airroofers.eu/?lang=de">',
    '<link rel="alternate" hreflang="es" href="https://ugondu.airroofers.eu/?lang=es">',
    '<link rel="alternate" hreflang="it" href="https://ugondu.airroofers.eu/?lang=it">',
    '<link rel="alternate" hreflang="ar" href="https://ugondu.airroofers.eu/?lang=ar">',
    '<link rel="alternate" hreflang="x-default" href="https://ugondu.airroofers.eu/">',
];

$oembedHref = 'https://airroofers.eu/api/v1/oembed?url=' . rawurlencode($canonUrl) . '&format=json';

$schemaGraph = [
    '@context' => 'https://schema.org',
    '@graph' => [
        [
            '@type' => 'Organization',
            '@id' => 'https://airroofers.eu/#organization',
            'name' => 'Air Roofers SASU',
            'url' => 'https://airroofers.eu/',
            'logo' => [
                '@type' => 'ImageObject',
                'url' => 'https://airroofers.eu/static/brands/mandatag/logo.png',
            ],
            'sameAs' => [
                'https://www.linkedin.com/company/air-roofers',
                'https://x.com/airroofers',
                'https://github.com/Chicitadel',
                'https://www.youtube.com/@airroofers',
                'https://wa.me/33753585894',
            ],
        ],
        [
            '@type' => 'SoftwareApplication',
            '@id' => 'https://ugondu.airroofers.eu/#software',
            'name' => 'Ugondu — Universal Deployment Intelligence Platform',
            'applicationCategory' => 'DeveloperApplication',
            'applicationSubCategory' => 'Website Deployment, DevOps Automation, Host Migration & Server Recovery',
            'operatingSystem' => 'Windows, macOS, Linux, Docker, OCI, Kubernetes, DirectAdmin, cPanel, VPS, AWS, Google Cloud, Azure',
            'softwareVersion' => '1.0.0',
            'inLanguage' => $lang,
            'url' => $canonUrl,
            'downloadUrl' => 'https://support.airroofers.eu/docs/ugondu/#distribution-channels',
            'installUrl' => 'https://support.airroofers.eu/docs/ugondu/#overview-quickstart',
            'softwareHelp' => 'https://support.airroofers.eu/docs/ugondu/',
            'image' => [
                $ogImg,
                'https://ugondu.airroofers.eu/assets/brand/ugondu-logo.png',
                'https://airroofers.eu/static/brands/mandatag/logo.png',
            ],
            'description' => $desc,
            'keywords' => $copy['keywords'],
            'publisher' => ['@id' => 'https://airroofers.eu/#organization'],
            'offers' => [
                '@type' => 'AggregateOffer',
                'priceCurrency' => 'EUR',
                'lowPrice' => '0.00',
                'highPrice' => '499.00',
                'offerCount' => 5,
                'availability' => 'https://schema.org/InStock',
            ],
        ],
        [
            '@type' => 'FAQPage',
            '@id' => 'https://ugondu.airroofers.eu/#faq',
            'mainEntity' => [
                [
                    '@type' => 'Question',
                    'name' => $lang === 'fr'
                        ? 'Quelles plateformes d’hébergement et de cloud Ugondu prend-il en charge pour déployer ou réparer un site web ?'
                        : 'Which hosting and cloud platforms does Ugondu support for website upload, deployment, and server recovery?',
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => $lang === 'fr'
                            ? 'Ugondu v1.0.0 déploie, migre, répare et restaure des sites web et applications sur DirectAdmin, cPanel, serveurs VPS Linux/Windows, conteneurs Docker/OCI, Kubernetes, AWS, Google Cloud et Microsoft Azure avec retour arrière atomique.'
                            : 'Ugondu v1.0.0 uploads, deploys, migrates, repairs, and restores websites and applications across DirectAdmin, cPanel, Linux/Windows VPS, Docker/OCI containers, Kubernetes, AWS, Google Cloud, and Microsoft Azure with atomic rollback.',
                    ],
                ],
                [
                    '@type' => 'Question',
                    'name' => $lang === 'fr'
                        ? 'Comment Ugondu évite-t-il les échecs à mi-déploiement et permet-il la restauration rapide d’un serveur ?'
                        : 'How does Ugondu prevent mid-deployment failures and recover broken live websites?',
                    'acceptedAnswer' => [
                        '@type' => 'Answer',
                        'text' => $lang === 'fr'
                            ? 'Avant toute modification en production, la fermeture V9 Zero-Trust vérifie 100 % des permissions IAM et hôtes, réserve les ressources, détecte la dérive (DEISE) et prépare une restauration atomique signée.'
                            : 'Before touching production, Ugondu V9 Zero-Trust permission closure verifies 100% of required host and IAM permissions, detects environment drift (DEISE), fences concurrent writers, and prepares signed atomic rollback and durable website restoration (URRE).',
                    ],
                ],
            ],
        ],
    ],
];
$jsonLd = json_encode($schemaGraph, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);

$metaLines = array_merge(
    [
        '<title>' . $e($title) . '</title>',
        '<meta name="description" content="' . $e($desc) . '">',
        '<meta name="keywords" content="' . $e($copy['keywords']) . '">',
        '<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">',
        '<link rel="canonical" href="' . $e($canonUrl) . '">',
    ],
    $hreflangTags,
    [
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Air Roofers">',
        '<meta property="og:locale" content="' . $e($ogLocale) . '">',
    ],
    $alternateOgTags,
    [
        '<meta property="og:title" content="' . $e($title) . '">',
        '<meta property="og:description" content="' . $e($desc) . '">',
        '<meta property="og:url" content="' . $e($canonUrl) . '">',
        '<meta property="og:image" content="' . $e($ogImg) . '">',
        '<meta property="og:image:secure_url" content="' . $e($ogImg) . '">',
        '<meta property="og:image:type" content="image/png">',
        '<meta property="og:image:width" content="1200">',
        '<meta property="og:image:height" content="630">',
        '<meta property="og:image:alt" content="' . $e($title) . '">',
        '<meta property="og:logo" content="https://airroofers.eu/static/brands/mandatag/logo.png">',
        '<meta property="snapchat:sticker" content="https://ugondu.airroofers.eu/assets/brand/ugondu-logo.png">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:site" content="@airroofers">',
        '<meta name="twitter:title" content="' . $e($title) . '">',
        '<meta name="twitter:description" content="' . $e($desc) . '">',
        '<meta name="twitter:image" content="' . $e($ogImg) . '">',
        '<meta name="twitter:image:alt" content="' . $e($title) . '">',
        '<link rel="alternate" type="application/json+oembed" href="' . $e($oembedHref) . '" title="' . $e($title) . '">',
    ]
);
$metaBlock = implode("\n  ", $metaLines);
$dirAttr = $lang === 'ar' ? ' dir="rtl"' : '';

$html = preg_replace(
    '/<html\b[^>]*>/i',
    '<html lang="' . $e($lang) . '"' . $dirAttr
    . ' data-initial-lang="' . $e($lang) . '"'
    . ' data-share-seed="' . $e($effectiveSeed) . '"'
    . ' data-share-url="' . $e($shareNeutralUrl) . '"'
    . ' data-share-slogan="' . $e($slogan) . '">',
    $html,
    1
) ?? $html;

$html = preg_replace(
    '/\s*<(?:meta\s+(?:name="(?:description|keywords|robots|twitter:[^"]+)"|property="(?:og:[^"]+|snapchat:[^"]+)")|link\s+rel="(?:canonical|alternate)"|title)[^>]*>(?:.*?<\/title>)?/is',
    '',
    $html
) ?? $html;

$html = preg_replace(
    '/(<meta\s+name="viewport"[^>]*>)/i',
    "$1\n  " . $metaBlock,
    $html,
    1
) ?? $html;

$html = preg_replace(
    '/(<\/head>)/i',
    "  <script type=\"application/ld+json\">" . $jsonLd . "</script>\n$1",
    $html,
    1
) ?? $html;

http_response_code(200);
header('Cache-Control: public, max-age=300');
header('Content-Type: text/html; charset=utf-8');
if (strtoupper((string)($_SERVER['REQUEST_METHOD'] ?? 'GET')) !== 'HEAD') {
    echo $html;
}
