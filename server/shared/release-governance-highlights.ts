/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Multi-Locale Plain-Language Highlights
 * File           : release-governance-highlights.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-02
 * Last Modified  : 2027-01-02
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed (12-Locale Plain-Language Changelog Standard)
 * - Security Reviewed
 * - Architecture Controlled
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

export interface LocalizedHighlightPack {
  subject: string;
  intro: string;
  cta: string;
  items: Array<{ slug: string; title: string; summary: string }>;
}

export const LOCALIZED_HIGHLIGHTS: Record<string, LocalizedHighlightPack> = {
  en: {
    subject: 'Ugondu Update Available — Safer Status Checks, Universal 13-Family Host Engine & Smarter Guidance',
    intro: 'A new Ugondu update is ready. Every improvement below is written in plain everyday language so you can review what changed and open any item for full details.',
    cta: 'Review Update & Upgrade Now',
    items: [
      { slug: 'health-privacy', title: 'Private Server Status Checks', summary: 'Public status links now confirm whether Ugondu is up without revealing internal server details or error internals.' },
      { slug: 'smart-guidance', title: 'Guided Deployment & Recovery Suggestions', summary: 'Get plain-language guidance when planning a release, checking server issues, or recovering a broken site while keeping final approval in your hands.' },
      { slug: 'honest-host-support', title: 'Clear 5-Stage Universal Hosting Support Labels', summary: 'All 13 required hosting and cloud families share one unified engine and clearly show their verified support stage.' },
      { slug: 'language-and-defaults', title: 'Saved Language, Region & Mobile Long-Press Explainers', summary: 'Your chosen language, default provider, and region stay safely saved, and mobile users can press-and-hold any control for instant plain-language help.' },
    ],
  },
  fr: {
    subject: 'Mise à jour Ugondu disponible — Statut protégé, moteur universel 13 familles et aide guidée',
    intro: 'Une nouvelle mise à jour Ugondu est prête. Chaque nouveauté est expliquée simplement afin que vous puissiez comprendre son utilité et lire les détails en un clic.',
    cta: 'Voir les nouveautés et mettre à jour',
    items: [
      { slug: 'health-privacy', title: 'Vérifications de disponibilité plus discrètes', summary: 'Les liens publics confirment que le service fonctionne sans exposer les détails internes du serveur.' },
      { slug: 'smart-guidance', title: 'Conseils guidés de déploiement et restauration', summary: 'Obtenez des recommandations claires pour préparer une mise en ligne ou réparer un site tout en gardant la décision finale.' },
      { slug: 'honest-host-support', title: 'Qualification universelle transparente en 5 étapes', summary: 'Les 13 familles de plateformes requises fonctionnent sur un moteur unifié et affichent clairement leur niveau vérifié.' },
      { slug: 'language-and-defaults', title: 'Préférences de langue et aide mobile par appui prolongé', summary: 'Votre langue et votre région restent enregistrées, et un appui prolongé sur mobile affiche une explication claire de chaque commande.' },
    ],
  },
  de: {
    subject: 'Ugondu-Update verfügbar — Geschützte Statusprüfungen, universelle 13-Familien-Engine & geführte Hilfe',
    intro: 'Ein neues Ugondu-Update steht bereit. Jede Neuerung ist in klarer Alltagssprache beschrieben, damit Sie alle Vorteile sofort verstehen und öffnen können.',
    cta: 'Neuerungen ansehen & aktualisieren',
    items: [
      { slug: 'health-privacy', title: 'Geschützte Server-Statusprüfungen', summary: 'Öffentliche Statuslinks bestätigen den Betrieb von Ugondu, ohne interne Server- oder Fehlerdetails offenzulegen.' },
      { slug: 'smart-guidance', title: 'Geführte Bereitstellungs- und Wiederherstellungshilfe', summary: 'Erhalten Sie leicht verständliche Empfehlungen für Veröffentlichungen und Reparaturen — die endgültige Freigabe bleibt stets bei Ihnen.' },
      { slug: 'honest-host-support', title: 'Klare 5-stufige Hosting-Unterstützungsanzeige', summary: 'Alle 13 Hosting- und Cloud-Familien nutzen eine gemeinsame Engine und zeigen transparent ihren geprüften Status.' },
      { slug: 'language-and-defaults', title: 'Gespeicherte Sprache, Region & mobile Langdruck-Hilfe', summary: 'Ihre Sprache und Standardregion bleiben sicher gespeichert, und auf Mobilgeräten erklärt ein langer Druck jede Funktion sofort.' },
    ],
  },
  es: {
    subject: 'Actualización de Ugondu disponible — Estado privado, motor universal de 13 familias y guía clara',
    intro: 'Hay una nueva actualización de Ugondu lista para instalar. Cada mejora se explica en lenguaje cotidiano para que pueda revisarla y abrir los detalles fácilmente.',
    cta: 'Ver novedades y actualizar ahora',
    items: [
      { slug: 'health-privacy', title: 'Comprobaciones de estado privadas', summary: 'Los enlaces públicos confirman que Ugondu está activo sin exponer nombres internos ni detalles técnicos de errores.' },
      { slug: 'smart-guidance', title: 'Guía paso a paso para despliegues y recuperación', summary: 'Reciba sugerencias claras para planificar lanzamientos o recuperar un sitio, manteniendo siempre la aprobación final en sus manos.' },
      { slug: 'honest-host-support', title: 'Etiquetas claras de compatibilidad en 5 niveles', summary: 'Las 13 familias de servidores y nube comparten un mismo motor y muestran claramente su nivel verificado.' },
      { slug: 'language-and-defaults', title: 'Idioma guardado y explicaciones por pulsación larga', summary: 'Su idioma y región preferidos se conservan guardados, y en móvil puede mantener pulsado cualquier botón para ver ayuda clara.' },
    ],
  },
  it: {
    subject: 'Aggiornamento Ugondu disponibile — Controlli di stato protetti, motore universale a 13 famiglie e guida chiara',
    intro: 'È pronto un nuovo aggiornamento di Ugondu. Ogni miglioramento è descritto in modo semplice per permetterti di capire cosa cambia e aprire subito i dettagli.',
    cta: 'Scopri le novità e aggiorna ora',
    items: [
      { slug: 'health-privacy', title: 'Controlli di stato del server riservati', summary: 'I collegamenti pubblici confermano che Ugondu è operativo senza mostrare dettagli interni del server.' },
      { slug: 'smart-guidance', title: 'Suggerimenti guidati per rilasci e ripristino', summary: 'Ricevi indicazioni chiare per pianificare pubblicazioni o riparare un sito mantenendo sempre il controllo finale.' },
      { slug: 'honest-host-support', title: 'Livelli di supporto hosting chiari in 5 fasi', summary: 'Tutte le 13 famiglie di hosting e cloud condividono lo stesso motore e indicano con trasparenza il livello verificato.' },
      { slug: 'language-and-defaults', title: 'Lingua salvata e spiegazioni mobili a pressione prolungata', summary: 'Lingua e area geografica restano salvate e da smartphone puoi tenere premuto un controllo per leggere subito una spiegazione chiara.' },
    ],
  },
  ar: {
    subject: 'تحديث Ugondu متاح الآن — فحوصات حالة آمنة، محرك استضافة موحد لـ 13 فئة وإرشاد مبسط',
    intro: 'يتوفر تحديث جديد لمنصة Ugondu. تم شرح كل تحسين بلغة واضحة ومباشرة لتتمكن من مراجعة التغييرات وفتح التفاصيل بنقرة واحدة.',
    cta: 'استعراض التحديثات والترقية الآن',
    items: [
      { slug: 'health-privacy', title: 'فحوصات حالة خادم تحفظ الخصوصية', summary: 'تؤكد الروابط العامة أن الخدمة تعمل دون كشف أي تفاصيل داخلية للخادم أو رسائل الأخطاء.' },
      { slug: 'smart-guidance', title: 'إرشادات واضحة للنشر واستعادة المواقع', summary: 'احصل على توجيهات مبسطة عند تخطيط النشر أو إصلاح موقع مع إبقاء الموافقة النهائية بيدك دائماً.' },
      { slug: 'honest-host-support', title: 'تصنيف واضح من 5 مراحل لدعم الاستضافة', summary: 'تعمل جميع فئات الاستضافة والسحابة الـ 13 على محرك موحد وتعرض بوضوح مستوى الاعتماد الفعلي لكل منصة.' },
      { slug: 'language-and-defaults', title: 'حفظ اللغة والمنطقة وشرح فوري بالضغط المطول على الجوال', summary: 'تبقى لغتك ومنطقتك المفضلة محفوظة بأمان، ويمكن لمستخدمي الجوال الضغط المطول على أي زر لعرض شرح مبسط فوري.' },
    ],
  },
  pt: {
    subject: 'Atualização do Ugondu disponível — Verificações privadas, motor universal de 13 famílias e orientação simples',
    intro: 'Uma nova atualização do Ugondu está pronta. Cada melhoria abaixo é explicada em linguagem simples para você entender facilmente o que mudou.',
    cta: 'Ver novidades e atualizar agora',
    items: [
      { slug: 'health-privacy', title: 'Verificações de status com privacidade', summary: 'Os links públicos confirmam que o Ugondu está online sem expor detalhes internos do servidor.' },
      { slug: 'smart-guidance', title: 'Orientação guiada para publicação e recuperação', summary: 'Receba sugestões claras para planejar lançamentos ou recuperar um site, mantendo a aprovação final sempre com você.' },
      { slug: 'honest-host-support', title: 'Níveis transparentes de suporte em 5 etapas', summary: 'Todas as 13 famílias de hospedagem e nuvem usam o mesmo motor e mostram claramente seu nível verificado.' },
      { slug: 'language-and-defaults', title: 'Idioma salvo e ajuda móvel por toque longo', summary: 'Seu idioma e região padrão ficam salvos com segurança, e no celular basta pressionar e segurar qualquer botão para ver uma explicação clara.' },
    ],
  },
  nl: {
    subject: 'Ugondu-update beschikbaar — Veilige statuscontroles, universele 13-familie-engine & duidelijke hulp',
    intro: 'Er staat een nieuwe Ugondu-update klaar. Elke verbetering wordt in begrijpelijke taal uitgelegd zodat u direct ziet wat er is vernieuwd.',
    cta: 'Bekijk wijzigingen en werk bij',
    items: [
      { slug: 'health-privacy', title: 'Beschermde serverstatuscontroles', summary: 'Openbare statuslinks bevestigen dat Ugondu online is zonder interne server- of foutdetails vrij te geven.' },
      { slug: 'smart-guidance', title: 'Begeleide tips voor uitrol en herstel', summary: 'Ontvang heldere adviezen bij het plannen van releases of herstellen van een site, terwijl de definitieve goedkeuring altijd bij u blijft.' },
      { slug: 'honest-host-support', title: 'Duidelijke 5-staps ondersteuningslabels', summary: 'Alle 13 vereiste hosting- en cloudfamilies werken op één motor en tonen transparant hun geverifieerde niveau.' },
      { slug: 'language-and-defaults', title: 'Opgeslagen taal, regio & mobiele lang-indrukken hulp', summary: 'Uw taal en voorkeursregio blijven veilig bewaard en op mobiel toont lang indrukken direct een duidelijke uitleg.' },
    ],
  },
  ja: {
    subject: 'Ugondu アップデートのお知らせ — 安全な稼働確認、13系統ユニバーサル基盤、わかりやすいガイド',
    intro: '新しい Ugondu アップデートが利用可能です。主な改善点をわかりやすい言葉でまとめており、各項目の詳細をすぐに確認できます。',
    cta: '更新内容を確認してアップデート',
    items: [
      { slug: 'health-privacy', title: 'プライバシーに配慮した稼働チェック', summary: '公開ステータス確認では内部サーバー情報やエラー詳細を露出せず、正常稼働のみを安全に通知します。' },
      { slug: 'smart-guidance', title: 'リリースと復旧のためのわかりやすいガイド', summary: '公開計画や障害復旧の手順を平易な案内で支援し、最終承認は常に利用者の手元で管理できます。' },
      { slug: 'honest-host-support', title: '5段階で明確なホスティング対応表示', summary: '13のクラウド・サーバー系統を統一エンジンで扱い、検証済みの対応段階を分かりやすく表示します。' },
      { slug: 'language-and-defaults', title: '言語・地域設定の保存とモバイル長押しヘルプ', summary: '選択した言語と地域設定が安全に保存され、スマートフォンでは長押しで各項目の説明をすぐに確認できます。' },
    ],
  },
  ko: {
    subject: 'Ugondu 업데이트 안내 — 안전한 상태 확인, 13개 호스팅 통합 엔진 및 쉬운 안내',
    intro: '새로운 Ugondu 업데이트가 준비되었습니다. 변경된 주요 기능을 이해하기 쉬운 말로 정리해 두었으며 클릭하여 자세히 볼 수 있습니다.',
    cta: '변경 사항 보기 및 업데이트',
    items: [
      { slug: 'health-privacy', title: '내부 정보를 감춘 안전한 상태 확인', summary: '공개 상태 확인 링크는 내부 서버 이름이나 오류 상세를 노출하지 않고 정상 작동 여부만 알려줍니다.' },
      { slug: 'smart-guidance', title: '배포 및 복구를 돕는 쉬운 안내', summary: '배포 계획과 사이트 복구 과정을 알기 쉽게 안내하며 최종 승인은 항상 사용자가 직접 결정합니다.' },
      { slug: 'honest-host-support', title: '5단계로 투명한 호스팅 지원 표시', summary: '13개 필수 클라우드 및 호스팅 제품군이 통합 엔진에서 동작하며 검증된 지원 단계를 명확히 보여줍니다.' },
      { slug: 'language-and-defaults', title: '언어·지역 저장 및 모바일 길게 누르기 설명', summary: '선택한 언어와 기본 지역이 안전하게 저장되며 모바일에서는 버튼을 길게 눌러 즉시 쉬운 설명을 볼 수 있습니다.' },
    ],
  },
  zh: {
    subject: 'Ugondu 更新可用 — 更安全的状态检查、13类统一托管引擎与简明引导',
    intro: '新的 Ugondu 更新已就绪。以下每项改进均采用通俗易懂的语言说明，方便您快速了解变化并点击查看详情。',
    cta: '查看更新内容并立即升级',
    items: [
      { slug: 'health-privacy', title: '更注重隐私的服务状态检查', summary: '公开状态接口仅确认服务是否在线，不再暴露内部服务器细节或原始错误信息。' },
      { slug: 'smart-guidance', title: '清晰易懂的发布与恢复引导', summary: '在规划上线、排查问题或恢复站点时提供浅显建议，最终确认权始终掌握在您手中。' },
      { slug: 'honest-host-support', title: '清晰的五阶段通用托管支持标识', summary: '全部 13 类托管与云平台运行在同一引擎上，并透明展示各自经过验证的支持阶段。' },
      { slug: 'language-and-defaults', title: '保存语言地区偏好与移动端长按说明', summary: '您选择的语言与默认区域将安全保留，手机端长按任意按钮即可即时查看通俗解释。' },
    ],
  },
  hi: {
    subject: 'Ugondu अपडेट उपलब्ध — सुरक्षित स्थिति जांच, 13-परिवार यूनिवर्सल इंजन और सरल मार्गदर्शन',
    intro: 'नया Ugondu अपडेट तैयार है। नीचे दिए गए हर सुधार को सरल भाषा में समझाया गया है ताकि आप आसानी से बदलाव देख सकें और विवरण खोल सकें।',
    cta: 'नए बदलाव देखें और अपडेट करें',
    items: [
      { slug: 'health-privacy', title: 'निजी और सुरक्षित सर्वर स्थिति जांच', summary: 'सार्वजनिक स्थिति लिंक आंतरिक सर्वर या त्रुटि विवरण उजागर किए बिना सेवा के चालू होने की पुष्टि करते हैं।' },
      { slug: 'smart-guidance', title: 'रिलीज़ और रिकवरी के लिए सरल मार्गदर्शन', summary: 'नया संस्करण जारी करने या साइट को पुनर्स्थापित करने में आसान सुझाव पाएं, जबकि अंतिम स्वीकृति हमेशा आपके हाथ में रहती है।' },
      { slug: 'honest-host-support', title: 'स्पष्ट 5-चरणीय होस्टिंग समर्थन स्तर', summary: 'सभी 13 आवश्यक क्लाउड और होस्टिंग परिवार एक ही इंजन पर चलते हैं और अपना सत्यापित समर्थन स्तर साफ़ दिखाते हैं।' },
      { slug: 'language-and-defaults', title: 'सहेजी गई भाषा, क्षेत्र और मोबाइल लॉन्ग-प्रेस सहायता', summary: 'आपकी चुनी हुई भाषा और क्षेत्र सुरक्षित रहते हैं, और मोबाइल पर किसी भी बटन को देर तक दबाकर तुरंत सरल सहायता देखी जा सकती है।' },
    ],
  },
};
