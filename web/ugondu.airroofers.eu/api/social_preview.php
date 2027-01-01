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
            'Production-qualified on AWS and native CLI, and integration-tested across Google Cloud, Azure, Kubernetes, Docker/OCI, cPanel, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS, Windows/Linux/macOS, and On-Premises.',
        ],
        'fr' => [
            'Déployez sereinement, migrez sans stress et restaurez tout site web en production en toute confiance.',
            'Votre travail mérite un moteur de déploiement qui vérifie chaque permission avant de toucher au serveur.',
            'De l’hébergement mutualisé au multi-cloud : publiez, réparez, migrez et restaurez vos serveurs simplement.',
            'Déploiement web sans mauvaise surprise, retour arrière atomique et réparation serveur en une commande.',
            'Conçu pour les équipes qui veulent réussir chaque mise en ligne, migration d’hôte et restauration.',
            'Qualifié en production sur AWS et CLI natif, et testé en intégration sur Google Cloud, Azure, Kubernetes, Docker/OCI, cPanel, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS et Sur Site.',
        ],
        'de' => [
            'Websites ruhig bereitstellen, sicher migrieren und Live-Server jederzeit zuverlässig wiederherstellen.',
            'Produktionsqualifiziert auf AWS und nativem CLI, mit Docker/OCI-Unterstützung sowie DirectAdmin-, cPanel-, VPS- und Kubernetes-Adaptern.',
        ],
        'es' => [
            'Despliegue con tranquilidad, migre sin riesgos y recupere cualquier sitio web o servidor en minutos.',
            'Calificado en producción para AWS y CLI nativo, con soporte Docker/OCI y adaptadores DirectAdmin, cPanel, VPS y Kubernetes.',
        ],
        'it' => [
            'Distribuisci con serenità, migra in sicurezza e ripristina qualsiasi sito web o server senza stress.',
            'Qualificato in produzione su AWS e CLI nativo, con supporto Docker/OCI e adattatori DirectAdmin, cPanel, VPS e Kubernetes.',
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
            'title' => 'Ugondu (v1.0.0) — Governed Deployment, Host Migration & Server Recovery | Air Roofers',
            'summary' => 'Universal 13-family deployment engine: Stage 5 Production-Qualified on AWS and native Windows/Linux/macOS CLI, and Stage 3 Integration-Tested across Google Cloud, Microsoft Azure, Kubernetes, Docker/OCI, cPanel/WHM, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS/bare-metal, and On-Premises hosts (pending physical host receipts).',
            'keywords' => 'Ugondu, Air Roofers, governed deployment, DevOps automation, server recovery, host migration, AWS deployment, Docker OCI, DirectAdmin adapter, cPanel adapter, VPS adapter, Kubernetes adapter, atomic rollback',
        ],
        'fr' => [
            'title' => 'Ugondu (v1.0.0) — Déploiement Gouverné, Migration d’Hôte & Restauration Serveur | Air Roofers',
            'summary' => 'Moteur universel 13 familles : Qualifié Production (Étape 5) sur AWS et CLI natif Windows/Linux/macOS, et Testé en Intégration (Étape 3) sur Google Cloud, Azure, Kubernetes, Docker/OCI, cPanel/WHM, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS et Sur Site (reçus physiques requis).',
            'keywords' => 'Ugondu, Air Roofers, déploiement gouverné, automatisation DevOps, restauration serveur, migration hébergeur, AWS, Docker OCI, adaptateur DirectAdmin, cPanel, VPS, Kubernetes',
        ],
        'de' => [
            'title' => 'Ugondu (v1.0.0) — Kontrollierte Bereitstellung, Host-Migration & Server-Wiederherstellung | Air Roofers',
            'summary' => 'Produktionsqualifiziert auf AWS und nativem CLI, bedingt unterstützt auf Docker/OCI, mit DirectAdmin-, cPanel-, VPS- und Kubernetes-Adaptern sowie geplanten GCP/Azure-Zielen.',
            'keywords' => 'Ugondu, Air Roofers, Deployment, DevOps Automatisierung, Server Wiederherstellung, AWS, Docker OCI, DirectAdmin, cPanel, VPS, Kubernetes',
        ],
        'es' => [
            'title' => 'Ugondu (v1.0.0) — Despliegue Gobernado, Migración de Host y Recuperación de Servidores | Air Roofers',
            'summary' => 'Calificado en producción en AWS y CLI nativo, soporte condicional en Docker/OCI, con adaptadores DirectAdmin, cPanel, VPS y Kubernetes y destinos GCP/Azure planificados.',
            'keywords' => 'Ugondu, Air Roofers, despliegue gobernado, automatización DevOps, recuperación de servidor, AWS, Docker OCI, DirectAdmin, cPanel, VPS, Kubernetes',
        ],
        'it' => [
            'title' => 'Ugondu (v1.0.0) — Distribuzione Governata, Migrazione Host e Ripristino Server | Air Roofers',
            'summary' => 'Qualificato in produzione su AWS e CLI nativo, supporto condizionale Docker/OCI, adattatori DirectAdmin, cPanel, VPS e Kubernetes e destinazioni GCP/Azure pianificate.',
            'keywords' => 'Ugondu, Air Roofers, distribuzione governata, automazione DevOps, ripristino server, AWS, Docker OCI, DirectAdmin, cPanel, VPS, Kubernetes',
        ],
        'ar' => [
            'title' => 'Ugondu (v1.0.0) — منصة النشر المحكوم ونقل الاستضافة واستعادة الخوادم | Air Roofers',
            'summary' => 'مؤهل للإنتاج على AWS وواجهة سطر الأوامر الأصلية، ومدعوم بشروط على Docker/OCI، مع محولات DirectAdmin وcPanel وVPS وKubernetes وأهداف GCP/Azure المخطط لها.',
            'keywords' => 'Ugondu, Air Roofers, نشر محكوم, أتمتة DevOps, استعادة الخادم, AWS, Docker OCI, DirectAdmin, cPanel, VPS, Kubernetes',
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
            'operatingSystem' => 'Windows AMD64, Linux AMD64, macOS ARM64 (Production-Qualified Native CLI); AWS (Production-Qualified); Windows/Linux/macOS Hosts, GCP, Azure, Kubernetes, Docker/OCI, cPanel/WHM, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS, On-Premises (Integration-Tested)',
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
                            ? 'AWS (eu-west-3 OIDC/ECS/ECR/KMS) et les binaires CLI natifs Windows/Linux/macOS sont Qualifiés Production (Étape 5). Les hôtes Windows/Linux/macOS, Google Cloud, Microsoft Azure, Kubernetes, Docker/OCI, cPanel/WHM, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS et Sur Site sont Testés en Intégration (Étape 3) avec repli sécurisé négocié, en attente des reçus physiques.'
                            : 'AWS (eu-west-3 OIDC/ECS/ECR/KMS) and native Windows/Linux/macOS CLI binaries are Stage 5 Production-Qualified. Windows/Linux/macOS hosts, Google Cloud, Microsoft Azure, Kubernetes, Docker/OCI, cPanel/WHM, DirectAdmin, Plesk/CyberPanel/ISPConfig/HestiaCP/CloudPanel, VPS/bare-metal, and On-Premises/Private Cloud are Stage 3 Integration-Tested with negotiated secure fallback workflows, pending physical host qualification receipts.',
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
