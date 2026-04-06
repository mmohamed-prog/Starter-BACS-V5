(function(){
'use strict';

/* assets/app-config.js */
const APP_CONFIG = {
  calendlyUrl: 'https://calendly.com/ecoverta/30min',
  calendlyLabel: 'Planifier un échange de cadrage',
  calendlyHelper: '30 min pour qualifier votre feuille de route BACS.',
  contactEmail: 'contact@ecovertaconsult.com',
  formspreeEndpoint: '',
  siteName: "EcoVertaConsul't",
  seoTitle: "Pré-diagnostic Décret BACS — note de cadrage initiale | EcoVertaConsul't",
  seoDescription: 'Évaluez votre situation au regard du Décret BACS, identifiez les priorités d’action et obtenez une première lecture de l’effort de mise en conformité.',
  seoImage: 'https://www.ecovertaconsult.com/pre-diagnostic-decret-bacs/assets/img/site-illustration.png'
};


/* assets/scoring.js */
function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function computePriorityScore(poste) {
  let score = 0;

  if (Number.isFinite(poste.payback)) {
    if (poste.payback <= 3) score += 30;
    else if (poste.payback <= 5) score += 24;
    else if (poste.payback <= 8) score += 17;
    else if (poste.payback <= 12) score += 10;
    else score += 4;
  }

  if (poste.gainPct >= 18) score += 24;
  else if (poste.gainPct >= 12) score += 18;
  else if (poste.gainPct >= 7) score += 10;
  else score += 4;

  if (poste.capexM2 <= 15) score += 18;
  else if (poste.capexM2 <= 50) score += 12;
  else if (poste.capexM2 <= 100) score += 7;

  if (poste.complexity === 'low') score += 14;
  else if (poste.complexity === 'medium') score += 8;
  else score += 3;

  if (poste.regulatory) score += 12;
  if (poste.priority === 'quick-win') score += 10;
  if (poste.dependsSatisfied) score += 4;
  if (poste.maturityFit) score += 5;

  return clamp(Math.round(score));
}

function classifyPoste(score) {
  if (score >= 78) return 'quick_win';
  if (score >= 55) return 'prioritaire';
  return 'structurant';
}

function computeLeadScore(site) {
  let score = 0;
  const gapPct = Number(site.gapPct) || 0;

  if (gapPct >= 30) score += 24;
  else if (gapPct >= 18) score += 16;
  else if (gapPct >= 8) score += 9;
  else score += 4;

  if (site.surface >= 10000) score += 18;
  else if (site.surface >= 5000) score += 14;
  else if (site.surface >= 1500) score += 9;
  else score += 5;

  if (site.gtb === 'non') score += 14;
  else if (site.gtb === 'partielle') score += 7;

  if (site.projectIntent === 'travaux_12m') score += 12;
  else if (site.projectIntent === 'travaux_24m') score += 8;
  else if (site.projectIntent === 'audit') score += 5;

  if (site.segment === 'public') score += 8;
  if (site.dataQuality === 'bonne') score += 5;
  if (site.dataQuality === 'faible') score -= 2;

  return clamp(Math.round(score));
}


/* assets/business-rules.js */
const USAGE_RULES = {
  bureaux: { benchmark: 185, capexFactor: 1.0, complexity: 1.0 },
  enseignement: { benchmark: 150, capexFactor: 0.96, complexity: 0.95 },
  sante: { benchmark: 310, capexFactor: 1.18, complexity: 1.16 },
  commerce: { benchmark: 260, capexFactor: 1.08, complexity: 1.05 },
  hotel: { benchmark: 280, capexFactor: 1.10, complexity: 1.08 },
  mixte: { benchmark: 230, capexFactor: 1.04, complexity: 1.05 },
  autre: { benchmark: 210, capexFactor: 1.0, complexity: 1.0 }
};

const SEGMENT_FACTORS = {
  tertiaire: { urgencyBonus: 8 },
  public: { urgencyBonus: 10 },
  industrie: { urgencyBonus: 5 }
};

const GTB_FACTORS = {
  non: { savings: 1.12, maturityPenalty: 16, capex: 1.08 },
  partielle: { savings: 1.0, maturityPenalty: 7, capex: 1.0 },
  complete: { savings: 0.92, maturityPenalty: 0, capex: 0.93 }
};

const DATA_QUALITY = {
  faible: { reliability: 52, savings: 0.94, capex: 1.05 },
  moyenne: { reliability: 72, savings: 1.0, capex: 1.0 },
  bonne: { reliability: 88, savings: 1.03, capex: 0.98 }
};

const PROJECT_INTENT = {
  aucune: { urgency: 0, capex: 1.0 },
  audit: { urgency: 7, capex: 0.98 },
  travaux_24m: { urgency: 11, capex: 1.0 },
  travaux_12m: { urgency: 16, capex: 1.03 }
};

const SIZE_BUCKETS = [
  { max: 1500, capex: 1.08, reliability: 0 },
  { max: 5000, capex: 1.0, reliability: 3 },
  { max: 12000, capex: 0.95, reliability: 5 },
  { max: Infinity, capex: 0.91, reliability: 7 }
];

const AIDE_LIMITS = { min: 0, max: 60 };

const CATALOG_CATEGORY_FACTORS = {
  pilotage: { synergy: 1.0, repeatPenalty: 0.88 },
  instrumentation: { synergy: 0.98, repeatPenalty: 0.9 },
  supervision: { synergy: 1.02, repeatPenalty: 0.9 },
  cvc: { synergy: 1.05, repeatPenalty: 0.9 },
  commissionnement: { synergy: 1.03, repeatPenalty: 0.92 }
};

const BACS_FRAME = {
  decreeLabel: 'Décret BACS',
  thresholdKwPrimary: 70,
  thresholdKwLegacy: 290,
  targetDate70Kw: '2027-01-01',
  targetDate290Kw: '2025-01-01'
};


/* assets/catalog.js */
const MEASURES_CATALOG = [
  { id: 'gtb_socle', label: 'GTB / BACS socle', gain: 0.11, capexM2: 16, complexity: 'medium', regulatory: true, priority: 'quick-win', category: 'pilotage', active: true },
  { id: 'sous_comptage', label: 'Sous-comptage et remontées horaires', gain: 0.04, capexM2: 7, complexity: 'low', regulatory: true, priority: 'quick-win', category: 'instrumentation', active: true },
  { id: 'programmation', label: 'Calendriers, consignes et arrêt / relance', gain: 0.05, capexM2: 3, complexity: 'low', regulatory: true, priority: 'quick-win', category: 'pilotage', dependencies: ['gtb_socle'], active: true },
  { id: 'supervision', label: 'Supervision centralisée', gain: 0.06, capexM2: 9, complexity: 'medium', regulatory: true, priority: 'quick-win', category: 'supervision', dependencies: ['gtb_socle'], active: true },
  { id: 'interoperabilite', label: 'Interopérabilité et nomenclature des points', gain: 0.03, capexM2: 5, complexity: 'medium', regulatory: true, priority: 'quick-win', category: 'pilotage', active: true },
  { id: 'alarmes', label: 'Alarmes, dérives et suivi des défauts', gain: 0.04, capexM2: 4, complexity: 'low', regulatory: true, priority: 'quick-win', category: 'supervision', dependencies: ['supervision'], active: true },
  { id: 'zonage_sondes', label: 'Zonage, sondes et remontées d’ambiance', gain: 0.05, capexM2: 11, complexity: 'medium', regulatory: false, priority: 'structurant', category: 'cvc', active: true },
  { id: 'optim_cvc', label: 'Optimisation des séquences CVC', gain: 0.08, capexM2: 14, complexity: 'medium', regulatory: true, priority: 'quick-win', category: 'cvc', dependencies: ['gtb_socle'], active: true },
  { id: 'commissionnement', label: 'Commissionnement et re-réglages', gain: 0.06, capexM2: 6, complexity: 'medium', regulatory: false, priority: 'structurant', category: 'commissionnement', dependencies: ['gtb_socle'], active: true }
];

function cloneCatalog() {
  return MEASURES_CATALOG.map(item => ({ ...item, selected: false }));
}


/* assets/storage.js */
const STORAGE_KEY = 'ecoverta_bacs_wizard_v1';

function saveState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, savedAt: new Date().toISOString() }));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function clearState() {
  localStorage.removeItem(STORAGE_KEY);
}


/* assets/multisite.js */
function computePortfolio(sites) {
  const validSites = (sites || []).filter(site => site && Number.isFinite(site.surface) && site.surface > 0);
  const totalSurface = validSites.reduce((sum, site) => sum + site.surface, 0);
  const totalSavings = validSites.reduce((sum, site) => sum + (site.savingsEur || 0), 0);
  const totalCapex = validSites.reduce((sum, site) => sum + (site.investNet || 0), 0);
  const totalCo2 = validSites.reduce((sum, site) => sum + (site.co2Saved || 0), 0);
  const weightedGap = validSites.reduce((sum, site) => sum + ((site.gapPct || 0) * site.surface), 0);
  const avgGap = totalSurface ? weightedGap / totalSurface : 0;
  const roi = totalSavings > 0 ? totalCapex / totalSavings : null;
  const avgLead = validSites.length ? validSites.reduce((sum, site) => sum + (site.leadScore || 0), 0) / validSites.length : 0;
  const avgReliability = validSites.length ? validSites.reduce((sum, site) => sum + (site.reliabilityScore || 0), 0) / validSites.length : 0;
  const avgSavingsRate = validSites.length ? validSites.reduce((sum, site) => sum + (site.annualSavingsRate || 0), 0) / validSites.length : 0;

  let status = 'à construire';
  if (validSites.length) {
    if (avgLead >= 80 || avgGap >= 25) status = 'prioritaire';
    else if (avgLead >= 55 || avgGap >= 12) status = 'à traiter';
    else status = 'à structurer';
  }

  const ranking = validSites
    .slice()
    .sort((a, b) => ((b.leadScore || 0) * 0.6 + (b.reliabilityScore || 0) * 0.1 + (b.annualSavingsRate || 0) * 0.3) - ((a.leadScore || 0) * 0.6 + (a.reliabilityScore || 0) * 0.1 + (a.annualSavingsRate || 0) * 0.3));

  return {
    siteCount: validSites.length,
    totalSurface,
    totalSavings,
    totalCapex,
    totalCo2,
    avgGap,
    avgLead,
    avgReliability,
    avgSavingsRate,
    roi,
    status,
    ranking
  };
}

function buildPortfolioReadout(portfolio) {
  if (!portfolio || !portfolio.siteCount) return ['Aucun site n’a encore été ajouté au portefeuille.'];
  const lines = [];
  lines.push(`${portfolio.siteCount} site(s) analysé(s) pour ${Math.round(portfolio.totalSurface).toLocaleString('fr-FR')} m².`);
  lines.push(portfolio.status === 'prioritaire'
    ? 'Le portefeuille appelle une priorisation rapide des premières actions de pilotage et de mise en conformité.'
    : portfolio.status === 'à traiter'
      ? 'Le portefeuille nécessite un cadrage des arbitrages BACS à court terme.'
      : 'Le portefeuille peut être structuré par phases, avec une attention portée au bon phasage BACS.');

  if (portfolio.roi != null) lines.push(`ROI portefeuille estimé à ${portfolio.roi.toFixed(1).replace('.', ',')} ans.`);
  lines.push(`Niveau de fiabilité moyen : ${Math.round(portfolio.avgReliability || 0)}/100.`);
  lines.push(`Taux moyen d’économie annuelle estimé : ${Math.round(portfolio.avgSavingsRate || 0)}%.`);
  lines.push('Cette synthèse constitue une première lecture d’opportunité dans le cadre du Décret BACS, sans valider à elle seule l’assujettissement réglementaire de chaque site.');
  return lines;
}


/* assets/crm.js */
function openMailFallback(payload) {
  const lines = [
    'Bonjour,',
    '',
    'Voici une demande issue du pré-diagnostic Décret BACS EcoVerta.',
    '',
    `Nom : ${payload.name || '—'}`,
    `Email : ${payload.email || '—'}`,
    `Téléphone : ${payload.phone || '—'}`,
    `Organisation : ${payload.company || '—'}`,
    `Portefeuille : ${payload.portfolio_name || '—'}`,
    `Nombre de sites : ${payload.portfolio_sites || 0}`,
    `Surface : ${payload.portfolio_surface_m2 || 0} m²`,
    `CAPEX net : ${payload.portfolio_capex_net_eur || 0} €`,
    `Économies annuelles : ${payload.portfolio_savings_eur_an || 0} €`,
    `ROI portefeuille : ${payload.portfolio_roi_years ?? 'n/d'} ans`,
    `Top site : ${payload.top_site_name || '—'} (${payload.top_site_score || 0}/100)`,
    `Prochaine étape : ${payload.top_site_next_step || '—'}`,
    '',
    'Message :',
    payload.message || '—'
  ];

  const subject = encodeURIComponent(payload._subject || 'Demande EcoVerta');
  const body = encodeURIComponent(lines.join('\n'));
  window.location.href = `mailto:${APP_CONFIG.contactEmail || 'contact@ecovertaconsult.com'}?subject=${subject}&body=${body}`;
  return { mode: 'mailto' };
}

async function sendLead(payload) {
  if (!APP_CONFIG.formspreeEndpoint) {
    return openMailFallback(payload);
  }

  const res = await fetch(APP_CONFIG.formspreeEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) throw new Error('Erreur Formspree');
  return res.json();
}

function buildPayload({ contact, portfolio, topSite }) {
  return {
    name: contact.name || '',
    email: contact.email || '',
    phone: contact.phone || '',
    company: contact.company || '',
    message: contact.message || '',
    portfolio_name: portfolio?.name || '',
    portfolio_sites: portfolio?.siteCount || 0,
    portfolio_surface_m2: Math.round(portfolio?.totalSurface || 0),
    portfolio_capex_net_eur: Math.round(portfolio?.totalCapex || 0),
    portfolio_savings_eur_an: Math.round(portfolio?.totalSavings || 0),
    portfolio_roi_years: portfolio?.roi != null ? Number(portfolio.roi.toFixed(1)) : null,
    portfolio_avg_lead: Math.round(portfolio?.avgLead || 0),
    portfolio_avg_reliability: Math.round(portfolio?.avgReliability || 0),
    top_site_name: topSite?.name || '',
    top_site_score: topSite?.leadScore || 0,
    top_site_roi: topSite?.roi != null ? Number(topSite.roi.toFixed(1)) : null,
    top_site_next_step: topSite?.nextStep || '',
    _subject: `Pré-diagnostic Décret BACS — ${portfolio?.name || 'Nouveau portefeuille'}`
  };
}


/* assets/pdf.js */
function euro(v) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v || 0);
}

function safe(v) {
  return String(v ?? '—');
}

function drawHeader(doc, title, subtitle = '') {
  doc.setFillColor(16, 37, 27);
  doc.rect(0, 0, 210, 26, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text(title, 18, 16);
  if (subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(subtitle, 18, 22);
  }
}

function drawFooter(doc) {
  const page = doc.getNumberOfPages();
  const current = doc.internal.getCurrentPageInfo().pageNumber;
  doc.setDrawColor(220, 232, 223);
  doc.line(18, 287, 192, 287);
  doc.setTextColor(89, 114, 101);
  doc.setFontSize(8.5);
  doc.text("EcoVertaConsul't — Note de cadrage Décret BACS", 18, 292);
  doc.text(`Page ${current}/${page}`, 192, 292, { align: 'right' });
}

function drawSectionTitle(doc, title, y) {
  doc.setTextColor(16, 37, 27);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(title, 18, y);
}

function drawKpiCard(doc, x, y, w, h, label, value) {
  doc.setFillColor(248, 251, 249);
  doc.setDrawColor(217, 232, 223);
  doc.roundedRect(x, y, w, h, 4, 4, 'FD');
  doc.setTextColor(89, 114, 101);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(label.toUpperCase(), x + 5, y + 8);
  doc.setTextColor(22, 50, 39);
  doc.setFontSize(13);
  doc.text(value, x + 5, y + 17);
}

function writeBullets(doc, bullets, x, y, width, lineHeight = 5.5) {
  let cursor = y;
  bullets.forEach(bullet => {
    const lines = doc.splitTextToSize(`• ${bullet}`, width);
    doc.text(lines, x, cursor);
    cursor += lines.length * lineHeight;
  });
  return cursor;
}

async function loadImageAsDataUrl(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Impossible de charger l'image: ${response.status}`);
  const blob = await response.blob();
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

function addFooters(doc) {
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i += 1) {
    doc.setPage(i);
    drawFooter(doc);
  }
}

async function exportPortfolioPdf(data) {
  if (!window.jspdf || !window.jspdf.jsPDF) { throw new Error('Bibliothèque PDF indisponible'); }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const coverUrl = './assets/img/pdf-cover.png';

  try {
    const coverDataUrl = await loadImageAsDataUrl(coverUrl);
    doc.addImage(coverDataUrl, 'PNG', 0, 0, 210, 297);
  } catch (error) {
    console.warn('Couverture PDF non chargée, rendu de secours utilisé.', error);
    doc.setFillColor(244, 250, 247);
    doc.rect(0, 0, 210, 297, 'F');
  }

  doc.setFillColor(16, 37, 27);
  doc.roundedRect(15, 22, 180, 88, 8, 8, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text("EcoVertaConsul't", 22, 38);
  doc.setFontSize(18);
  doc.text('Pré-diagnostic Décret BACS', 22, 52);
  doc.setFontSize(13);
  doc.text('Note de cadrage initiale', 22, 61);
  doc.setFontSize(13);
  const intro = doc.splitTextToSize('Première lecture de situation, de priorités d’action et d’ordres de grandeur économiques.', 145);
  doc.text(intro, 22, 72);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  doc.text(`Portefeuille : ${safe(data.portfolioName || 'Sans nom')}`, 22, 92);
  doc.text(`Date : ${new Date().toLocaleDateString('fr-FR')}`, 22, 99);
  doc.text('Document d’aide à la décision — ne vaut pas validation réglementaire.', 22, 106);
  doc.setTextColor(255, 255, 255);
  doc.setFillColor(24, 180, 91);
  doc.roundedRect(22, 124, 78, 12, 6, 6, 'F');
  doc.text(APP_CONFIG.calendlyLabel || 'Planifier un échange', 27, 132);
  doc.link(22, 124, 78, 12, { url: APP_CONFIG.calendlyUrl });

  doc.addPage();
  drawHeader(doc, '1. Synthèse exécutive', 'Première lecture du portefeuille au regard du Décret BACS');
  const p = data.portfolio;
  const score = Math.round(p.avgLead || 0);
  drawKpiCard(doc, 18, 34, 54, 24, 'Sites', String(p.siteCount || 0));
  drawKpiCard(doc, 78, 34, 54, 24, 'Surface totale', `${Math.round(p.totalSurface || 0).toLocaleString('fr-FR')} m²`);
  drawKpiCard(doc, 138, 34, 54, 24, 'Priorité', `${score}/100`);
  drawKpiCard(doc, 18, 64, 54, 24, 'CAPEX net', euro(p.totalCapex || 0));
  drawKpiCard(doc, 78, 64, 54, 24, 'Économies/an', euro(p.totalSavings || 0));
  drawKpiCard(doc, 138, 64, 54, 24, 'Fiabilité', `${Math.round(p.avgReliability || 0)}/100`);

  drawSectionTitle(doc, 'Synthèse portefeuille', 102);
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  const readout = [
    `Statut portefeuille : ${safe(p.status)}.`,
    p.roi != null ? `ROI portefeuille estimé à ${p.roi.toFixed(1).replace('.', ',')} ans.` : 'ROI portefeuille non calculable à ce stade.',
    `CO₂ évité estimé : ${Math.round((p.totalCo2 || 0) / 1000).toLocaleString('fr-FR')} t/an.`,
    'Le classement croise le niveau d’équipement, l’effort estimé, la fiabilité des données et la priorité d’intervention.',
    'Cette note aide à prioriser des actions BACS ; elle ne confirme pas seule l’assujettissement réglementaire de chaque site.'
  ];
  let y = writeBullets(doc, readout, 18, 110, 174, 5.7);

  doc.autoTable({
    startY: y + 6,
    head: [['Site', 'Usage', 'Surface', 'Score', 'Fiabilité', 'ROI']],
    body: (p.ranking || []).map(s => [
      safe(s.name || 'Sans nom'),
      safe(s.usage || '—'),
      `${Math.round(s.surface || 0).toLocaleString('fr-FR')} m²`,
      `${s.leadScore || 0}/100`,
      `${s.reliabilityScore || 0}/100`,
      s.roi != null ? `${s.roi.toFixed(1).replace('.', ',')} ans` : 'n/d'
    ]),
    styles: { fontSize: 9, cellPadding: 2.8 },
    headStyles: { fillColor: [24, 180, 91] },
    alternateRowStyles: { fillColor: [248, 251, 249] }
  });

  doc.addPage();
  drawHeader(doc, '2. Cadre réglementaire rappelé', 'Hypothèses de lecture du document');
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10.5);
  y = writeBullets(doc, [
    'Le Décret BACS impose la mise en place de systèmes d’automatisation et de contrôle des bâtiments pour certaines installations tertiaires, selon les seuils de puissance et les échéances réglementaires applicables.',
    'Cette note constitue une aide à la priorisation et ne vaut pas confirmation réglementaire à elle seule.',
    'Le calcul reste un pré-diagnostic : il ne remplace ni une visite, ni une vérification réglementaire, ni un chiffrage d’exécution.',
    'Les ROI et CAPEX sont des ordres de grandeur de cadrage destinés à prioriser, pas des prix d’engagement.'
  ], 18, 42, 174, 6);
  drawSectionTitle(doc, 'Hypothèses de lecture', y + 8);
  y = writeBullets(doc, [
    'Niveau d’équipement : lecture interne EcoVerta du niveau de pilotage déclaré.',
    'Fiabilité : robustesse de la lecture en fonction des données saisies et des ratios calculés.',
    'Actions prioritaires : leviers BACS classés selon le ROI, l’impact et la portée réglementaire.',
    'Prochaine étape recommandée : échange de cadrage pour confirmer le périmètre et le phasage.'
  ], 18, y + 16, 174, 6);
  drawSectionTitle(doc, 'Prochaine étape recommandée', y + 16 + 32);
  doc.textWithLink(APP_CONFIG.calendlyLabel || 'Planifier un échange de cadrage', 18, y + 56, { url: APP_CONFIG.calendlyUrl });
  doc.setTextColor(89, 114, 101);
  doc.text(APP_CONFIG.calendlyHelper || '', 18, y + 63);

  (p.ranking || []).forEach((site, idx) => {
    doc.addPage();
    drawHeader(doc, `3.${idx + 1} Lecture par site`, safe(site.name || `Site ${idx + 1}`));
    drawKpiCard(doc, 18, 34, 40, 20, 'Score', `${site.leadScore || 0}/100`);
    drawKpiCard(doc, 62, 34, 40, 20, 'Fiabilité', `${site.reliabilityScore || 0}/100`);
    drawKpiCard(doc, 106, 34, 40, 20, 'ROI', site.roi != null ? `${site.roi.toFixed(1).replace('.', ',')} ans` : 'n/d');
    drawKpiCard(doc, 150, 34, 42, 20, 'Économies/an', euro(site.savingsEur || 0));

    doc.setTextColor(0, 0, 0);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.text('Caractéristiques du site', 18, 66);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    const profileLines = [
      `Segment : ${safe(site.segment || '—')} · Usage : ${safe(site.usage || '—')} · Surface : ${Math.round(site.surface || 0).toLocaleString('fr-FR')} m²`,
      `Conso actuelle : ${Math.round(site.act || 0).toLocaleString('fr-FR')} kWh · cible : ${Math.round(site.target || 0).toLocaleString('fr-FR')} kWh`,
      `GTB / pilotage déclaré : ${safe(site.gtb || '—')} · maturité BACS : ${safe(site.bacsStage || '—')}`,
      `Intensité : ${safe(site.actualIntensity)} kWh/m² · benchmark : ${safe(site.benchmarkIntensity)} kWh/m² · aide retenue : ${safe(site.aidesPct)}%`
    ];
    let cy = 74;
    profileLines.forEach(line => { doc.text(line, 18, cy); cy += 6; });

    drawSectionTitle(doc, 'Actions prioritaires', 102);
    doc.autoTable({
      startY: 108,
      head: [['Action', 'Catégorie', 'Score', 'CAPEX net', 'Économies/an', 'ROI']],
      body: (site.measures || []).map(m => [
        safe(m.label),
        safe(m.category),
        `${m.score}/100`,
        euro(m.capexNet),
        euro(m.savingsEur),
        Number.isFinite(m.payback) ? `${m.payback.toFixed(1).replace('.', ',')} ans` : 'n/d'
      ]),
      styles: { fontSize: 8.8, cellPadding: 2.3 },
      headStyles: { fillColor: [44, 123, 152] },
      alternateRowStyles: { fillColor: [248, 251, 249] }
    });

    let finalY = doc.lastAutoTable.finalY + 8;
    drawSectionTitle(doc, 'Points de vigilance', finalY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.6);
    finalY = writeBullets(doc, (site.warnings || []).slice(0, 5), 18, finalY + 8, 174, 5.3);
    drawSectionTitle(doc, 'Prochaine étape recommandée', finalY + 6);
    const next = doc.splitTextToSize(site.nextStep || 'Relire les hypothèses et organiser un échange de cadrage.', 174);
    doc.text(next, 18, finalY + 14);
  });

  doc.addPage();
  drawHeader(doc, '4. Prochaine étape recommandée', 'Confirmer les hypothèses et préparer la suite');
  doc.setTextColor(0, 0, 0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11);
  writeBullets(doc, [
    'Vérifier l’assujettissement et le périmètre des sites à partir des systèmes réellement présents et de leur puissance nominale utile.',
    'Valider les hypothèses de données, les schémas de pilotage et les contraintes d’exploitation.',
    'Prioriser les actions à lancer en premier et clarifier le phasage 3 ans / 5 ans si nécessaire.',
    'Préparer un cadrage d’étude, de consultation ou d’audit détaillé avec un budget et un planning plus robustes.'
  ], 18, 44, 174, 6);
  drawSectionTitle(doc, 'Planifier un échange de cadrage', 92);
  doc.setTextColor(24, 180, 91);
  doc.textWithLink(APP_CONFIG.calendlyLabel || 'Planifier un échange de cadrage', 18, 102, { url: APP_CONFIG.calendlyUrl });
  doc.setTextColor(0, 0, 0);
  doc.text(APP_CONFIG.contactEmail || 'contact@ecovertaconsult.com', 18, 114);
  doc.text("EcoVertaConsul't — La Courneuve (93)", 18, 122);

  addFooters(doc);
  doc.save(`note-cadrage-bacs-${safe(data.portfolioName || 'portefeuille').replace(/\s+/g, '-').toLowerCase()}.pdf`);
}


/* assets/engine.js */
function getUsageRule(usage) {
  return USAGE_RULES[usage] || USAGE_RULES.autre;
}

function getSegmentRule(segment) {
  return SEGMENT_FACTORS[segment] || SEGMENT_FACTORS.tertiaire;
}

function getSizeRule(surface) {
  return SIZE_BUCKETS.find(bucket => surface <= bucket.max) || SIZE_BUCKETS[SIZE_BUCKETS.length - 1];
}

function getMaturityLabel(gtb) {
  if (gtb === 'complete') return 'mature';
  if (gtb === 'partielle') return 'intermediaire';
  return 'faible';
}

function inferBacsStage(site) {
  if (site.gtb === 'complete') return 'socle déjà avancé';
  if (site.gtb === 'partielle') return 'socle partiellement couvert';
  return 'socle à structurer';
}

function buildWarnings(site, metrics) {
  const warnings = [];
  warnings.push(`L’assujettissement exact au ${BACS_FRAME.decreeLabel} doit être confirmé avec les systèmes concernés et la puissance nominale utile ; ce pré-diagnostic n’intègre pas ce contrôle juridique complet.`);
  if (!Number.isFinite(metrics.intensity) || metrics.intensity <= 0) warnings.push('Consommation spécifique non exploitable avec les données saisies.');
  if (metrics.intensityRatio < 0.65) warnings.push('La consommation actuelle paraît basse au regard du benchmark : vérifier les données de référence.');
  if (metrics.intensityRatio > 1.45) warnings.push('Le site est nettement au-dessus du benchmark : valider l’historique, les horaires et les usages particuliers.');
  if (site.dataQuality === 'faible') warnings.push('La qualité de données est faible : les ratios et le ROI doivent être confirmés avant arbitrage.');
  if (site.target >= site.act) warnings.push('La cible est supérieure ou égale à l’existant : le potentiel d’économie sera mécaniquement limité.');
  if (site.surface < 500) warnings.push('Petit site : attention aux effets de seuil sur les coûts unitaires et le ROI.');
  return warnings;
}

function computeSite(site, catalog) {
  const surface = Math.max(1, Number(site.surface) || 0);
  const act = Math.max(0, Number(site.act) || 0);
  const target = Math.max(0, Number(site.target) || 0);
  const price = Math.max(0, Number(site.price) || 0);
  const co2 = Math.max(0, Number(site.co2) || 0);
  const aidesPct = clamp(Number(site.aidesPct) || 0, AIDE_LIMITS.min, AIDE_LIMITS.max);
  const usageRule = getUsageRule(site.usage);
  const segmentRule = getSegmentRule(site.segment);
  const gtbRule = GTB_FACTORS[site.gtb] || GTB_FACTORS.non;
  const qualityRule = DATA_QUALITY[site.dataQuality] || DATA_QUALITY.moyenne;
  const intentRule = PROJECT_INTENT[site.projectIntent] || PROJECT_INTENT.aucune;
  const sizeRule = getSizeRule(surface);

  const gap = Math.max(0, act - target);
  const gapPct = act > 0 ? (gap / act) * 100 : 0;
  const intensity = surface > 0 ? act / surface : 0;
  const benchmark = usageRule.benchmark;
  const intensityRatio = benchmark > 0 ? intensity / benchmark : 1;
  const maturityLabel = getMaturityLabel(site.gtb);
  const bacsStage = inferBacsStage(site);

  let residual = act;
  const selectedMeasures = [];
  const selectedIds = [];
  const categoryCount = {};

  const eligible = (catalog || []).filter(item => item.selected);
  const effectiveCatalog = eligible.length ? eligible : (catalog || []).slice(0, 4).map(item => ({ ...item, selected: true }));

  const rankedCatalog = effectiveCatalog
    .map(item => {
      const categoryRule = CATALOG_CATEGORY_FACTORS[item.category] || { synergy: 1, repeatPenalty: 1 };
      const adjustedCapexM2 = item.capexM2 * usageRule.capexFactor * sizeRule.capex * gtbRule.capex * qualityRule.capex * intentRule.capex;
      const maturityFit = (site.gtb === 'non' && (item.category === 'pilotage' || item.category === 'instrumentation' || item.regulatory)) || (site.gtb === 'partielle' && item.category !== 'commissionnement');
      const theoreticalSavingsEur = act * item.gain * gtbRule.savings * qualityRule.savings * price;
      const estimatedPayback = theoreticalSavingsEur > 0 ? (adjustedCapexM2 * surface * (1 - aidesPct / 100)) / theoreticalSavingsEur : Infinity;
      const score = computePriorityScore({
        ...item,
        payback: estimatedPayback,
        gainPct: item.gain * 100,
        capexM2: adjustedCapexM2,
        dependsSatisfied: !item.dependencies?.length,
        maturityFit
      });
      return { ...item, adjustedCapexM2, score, maturityFit, categoryRule };
    })
    .sort((a, b) => b.score - a.score);

  rankedCatalog.forEach(item => {
    const depsOk = !item.dependencies?.length || item.dependencies.every(dep => selectedIds.includes(dep));
    if (!depsOk) return;

    const repeats = categoryCount[item.category] || 0;
    const diminishing = repeats > 0 ? Math.max(0.62, item.categoryRule.repeatPenalty ** repeats) : 1;
    const maturityBoost = item.maturityFit ? 1.06 : 0.96;
    const intensityBoost = intensityRatio > 1.2 ? 1.08 : intensityRatio < 0.85 ? 0.9 : 1.0;
    const gainFactor = item.categoryRule.synergy * diminishing * gtbRule.savings * qualityRule.savings * maturityBoost * intensityBoost;

    const gainKwh = Math.max(0, residual * item.gain * gainFactor);
    const savingsEur = gainKwh * price;
    const grossCapex = item.adjustedCapexM2 * surface;
    const aidFactor = item.regulatory ? 1.06 : 1.0;
    const netCapex = grossCapex * (1 - (aidesPct * aidFactor) / 100);
    const payback = savingsEur > 0 ? netCapex / savingsEur : Infinity;
    const finalScore = computePriorityScore({
      ...item,
      payback,
      gainPct: (gainKwh / Math.max(act, 1)) * 100,
      capexM2: item.adjustedCapexM2,
      dependsSatisfied: depsOk,
      maturityFit: item.maturityFit
    });

    const action = {
      id: item.id,
      label: item.label,
      category: classifyPoste(finalScore),
      score: finalScore,
      complexity: item.complexity,
      regulatory: item.regulatory,
      priority: item.priority,
      gainPct: round((gainKwh / Math.max(act, 1)) * 100, 1),
      gainKwh,
      savingsEur,
      capexGross: grossCapex,
      capexNet: Math.max(0, netCapex),
      capexM2: round(item.adjustedCapexM2, 1),
      payback: Number.isFinite(payback) ? payback : null,
      leverage: item.category,
      rationale: item.regulatory ? 'levier de pilotage / conformité BACS' : 'levier d’exploitation et de réglage'
    };

    selectedMeasures.push(action);
    selectedIds.push(item.id);
    categoryCount[item.category] = repeats + 1;
    residual = Math.max(0, residual - gainKwh);
  });

  const totalSavings = selectedMeasures.reduce((sum, m) => sum + m.savingsEur, 0);
  const totalCapexNet = selectedMeasures.reduce((sum, m) => sum + m.capexNet, 0);
  const totalCo2 = selectedMeasures.reduce((sum, m) => sum + (m.gainKwh * co2), 0);
  const roi = totalSavings > 0 ? totalCapexNet / totalSavings : null;
  const progressPct = gap > 0 ? clamp(((act - residual) / gap) * 100, 0, 100) : 100;
  const leadScore = clamp(computeLeadScore({ ...site, gapPct }) + segmentRule.urgencyBonus + intentRule.urgency + gtbRule.maturityPenalty * 0.35);
  const reliabilityScore = clamp(Math.round(qualityRule.reliability + sizeRule.reliability + (act > 0 ? 4 : -8) + (target > 0 ? 3 : -6) - (Math.abs(intensityRatio - 1) > 0.65 ? 6 : 0)));
  const annualSavingsRate = act > 0 ? (totalSavings / (act * price)) * 100 : 0;
  const warnings = buildWarnings(site, { intensity, intensityRatio });
  const nextStep = leadScore >= 80
    ? 'Valider la feuille de route BACS la plus pertinente pour ce site lors d’un échange de cadrage.'
    : leadScore >= 55
      ? 'Relire les hypothèses, confirmer les points sensibles et hiérarchiser les actions à engager.'
      : 'Compléter les données et affiner le périmètre BACS avant arbitrage.';

  return {
    ...site,
    aidesPct,
    gap,
    gapPct: round(gapPct, 1),
    optimizedConsumption: residual,
    investNet: totalCapexNet,
    savingsEur: totalSavings,
    co2Saved: totalCo2,
    roi,
    progressPct,
    leadScore: Math.round(leadScore),
    measures: selectedMeasures,
    topActions: selectedMeasures.slice().sort((a, b) => b.score - a.score).slice(0, 3),
    benchmarkIntensity: benchmark,
    actualIntensity: round(intensity, 1),
    intensityRatio: round(intensityRatio, 2),
    annualSavingsRate: round(annualSavingsRate, 1),
    reliabilityScore,
    warnings,
    maturityLabel,
    bacsStage,
    bacsDisclaimer: `Ce résultat aide à prioriser dans le cadre du ${BACS_FRAME.decreeLabel}, sans se substituer à une vérification d’assujettissement et de conformité.`,
    nextStep,
    capexPerM2: surface > 0 ? round(totalCapexNet / surface, 1) : 0,
    selectedMeasuresCount: selectedMeasures.length
  };
}

function buildSalesReadout(siteResult) {
  const lines = [];
  if (!siteResult) return lines;

  if ((siteResult.roi ?? Infinity) <= 4) lines.push('La trajectoire apparaît favorable à un cadrage rapide : les premiers leviers semblent activables avec un temps de retour court.');
  else if ((siteResult.roi ?? Infinity) <= 7) lines.push('La trajectoire semble économiquement défendable, sous réserve de confirmer les hypothèses techniques.');
  else lines.push('La trajectoire paraît plus structurante : le phasage et les contraintes d’exploitation devront être clarifiés.');

  if (siteResult.leadScore >= 80) lines.push('Priorité d’intervention élevée : taille, potentiel et urgence justifient un cadrage rapide.');
  else if (siteResult.leadScore >= 55) lines.push('Priorité d’intervention réelle : une revue de cadrage permettrait de confirmer les premiers arbitrages.');
  else lines.push('Priorité à confirmer : des informations complémentaires sont utiles avant arbitrage.');

  if (siteResult.reliabilityScore < 65) lines.push('Point d’attention : fiabilité des données moyenne à faible, à valider avant engagement.');
  else lines.push('Les données saisies permettent une première lecture relativement exploitable.');

  lines.push(siteResult.bacsDisclaimer);
  if ((siteResult.topActions || []).some(action => action.category === 'quick_win')) lines.push('Des quick wins de pilotage existent pour enclencher une première phase avec friction limitée.');
  if ((siteResult.topActions || []).some(action => action.regulatory)) lines.push('Au moins un levier combine intérêt économique et portée Décret BACS.');
  return lines;
}


/* assets/app.js */
const state = {
  currentStep: 0,
  portfolio: { name: '', customerType: 'tertiaire', targetYear: '2030', objective: 'economies' },
  currentSite: {
    name: '', segment: 'tertiaire', usage: 'bureaux', surface: 2400, act: 420000, target: 290000,
    price: 0.18, co2: 0.204, gtb: 'non', dataQuality: 'moyenne', projectIntent: 'aucune', aidesPct: 20
  },
  catalog: cloneCatalog(),
  sites: [],
  computedSite: null,
  portfolioResult: null,
  contact: { name: '', email: '', phone: '', company: '', message: '' }
};

const stepsMeta = [
  ['Étape 1 sur 5 — Cadre portefeuille', 'Renseignez le contexte du portefeuille, le type d’actifs concernés et le niveau de priorité donné au sujet BACS.'],
  ['Étape 2 sur 5 — Données site', 'Ajoutez un ou plusieurs sites et précisez les caractéristiques utiles à une première lecture Décret BACS.'],
  ['Étape 3 sur 5 — Leviers BACS', 'Sélectionnez les leviers techniques et organisationnels à intégrer dans l’analyse.'],
  ['Étape 4 sur 5 — Synthèse portefeuille', 'Consultez la lecture d’opportunité, les priorités, les ordres de grandeur économiques et les points de vigilance.'],
  ['Étape 5 sur 5 — Export & suite', 'Téléchargez la note de cadrage et préparez la prochaine étape.']
];

const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function makeSiteId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `site-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function ensureSiteIdentity(site) {
  return { ...site, siteId: site?.siteId || makeSiteId() };
}

function safeBind(selector, eventName, handler) {
  const node = $(selector);
  if (node) node.addEventListener(eventName, handler);
  return node;
}

function showToast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => { t.style.display = 'none'; }, 2400);
}

function euro(v) {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(v || 0);
}

function setStep(step) {
  state.currentStep = Math.max(0, Math.min(4, step));
  const [title, sub] = stepsMeta[state.currentStep];
  $('#wizardTitle').textContent = title;
  $('#wizardSub').textContent = sub;
  $('#wizardRemain').textContent = `${4 - state.currentStep} étape${4 - state.currentStep > 1 ? 's' : ''} restante${4 - state.currentStep > 1 ? 's' : ''}`;
  $('#progressFill').style.width = `${((state.currentStep + 1) / 5) * 100}%`;

  $$('.panel').forEach((p, i) => p.classList.toggle('active', i === state.currentStep));
  $$('#wizardSteps .step').forEach((s, i) => {
    s.classList.toggle('active', i === state.currentStep);
    s.classList.toggle('done', i < state.currentStep);
  });

  $('#prevBtn').style.visibility = state.currentStep === 0 ? 'hidden' : 'visible';
  $('#nextBtn').style.display = state.currentStep === 4 ? 'none' : 'inline-flex';
  if (state.currentStep === 3) renderPortfolioResults();
  if (state.currentStep === 4) syncContactFields();
}

function readPortfolioFields() {
  state.portfolio.name = $('#portfolioName').value.trim();
  state.portfolio.customerType = $('#customerType').value;
  state.portfolio.targetYear = $('#targetYear').value;
  state.portfolio.objective = $('#objective').value;
}

function readCurrentSiteFields() {
  state.currentSite = {
    name: $('#siteName').value.trim(),
    segment: $('#segment').value,
    usage: $('#usage').value,
    surface: Number($('#surface').value) || 0,
    act: Number($('#act').value) || 0,
    target: Number($('#target').value) || 0,
    price: Number($('#price').value) || 0,
    co2: Number($('#co2').value) || 0,
    gtb: $('#gtb').value,
    dataQuality: $('#dataQuality').value,
    projectIntent: $('#projectIntent').value,
    aidesPct: Number($('#aidesPct').value) || 0
  };
}

function syncPortfolioFields() {
  $('#portfolioName').value = state.portfolio.name;
  $('#customerType').value = state.portfolio.customerType;
  $('#targetYear').value = state.portfolio.targetYear;
  $('#objective').value = state.portfolio.objective;
}

function syncSiteFields() {
  const s = state.currentSite;
  $('#siteName').value = s.name;
  $('#segment').value = s.segment;
  $('#usage').value = s.usage;
  $('#surface').value = s.surface;
  $('#act').value = s.act;
  $('#target').value = s.target;
  $('#price').value = s.price;
  $('#co2').value = s.co2;
  $('#gtb').value = s.gtb;
  $('#dataQuality').value = s.dataQuality;
  $('#projectIntent').value = s.projectIntent;
  $('#aidesPct').value = s.aidesPct;
}

function renderCatalog() {
  const grid = $('#catalogGrid');
  grid.innerHTML = '';
  state.catalog.forEach(item => {
    const card = document.createElement('label');
    card.className = 'measure-card';

    const input = document.createElement('input');
    input.type = 'checkbox';
    input.dataset.id = String(item.id || '');
    input.checked = !!item.selected;

    const content = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = item.label || 'Mesure BACS';
    const detail = document.createElement('span');
    detail.textContent = `Gain ${Math.round((item.gain || 0) * 100)}% · CAPEX ${item.capexM2 || 0} €/m² · complexité ${item.complexity || 'moyenne'}`;
    const meta = document.createElement('div');
    meta.className = 'measure-meta';
    meta.textContent = `${item.regulatory ? 'Bonus réglementaire' : 'Levier technique'} · ${item.priority === 'quick-win' ? 'quick win' : 'structurant'}`;

    content.append(title, detail, meta);
    card.append(input, content);
    grid.appendChild(card);
  });

  grid.querySelectorAll('input[type="checkbox"]').forEach(input => {
    input.addEventListener('change', e => {
      const target = state.catalog.find(m => m.id === e.target.dataset.id);
      if (target) target.selected = e.target.checked;
      renderMeasureCounters();
      recomputeAllSitesFromCatalog();
    });
  });
  renderMeasureCounters();
}

function renderMeasureCounters() {
  const active = state.catalog.filter(m => m.selected);
  $('#activeMeasuresCount').textContent = String(active.length);
  $('#quickWinCount').textContent = String(active.filter(m => m.priority === 'quick-win').length);
  $('#structuringCount').textContent = String(active.filter(m => m.priority !== 'quick-win').length);
  const fallback = $('#measureFallbackHint');
  if (fallback) {
    fallback.textContent = active.length
      ? `Le calcul utilisera ${active.length} levier${active.length > 1 ? 's' : ''} sélectionné${active.length > 1 ? 's' : ''}.`
      : 'Aucun levier sélectionné : un socle BACS standard est appliqué par défaut pour la simulation.';
  }
}

function getEffectiveCatalog() {
  const active = state.catalog.filter(m => m.selected);
  return active.length ? state.catalog : state.catalog.map((m, idx) => ({ ...m, selected: idx < 4 }));
}

function recomputeAllSitesFromCatalog() {
  if (!state.sites.length) {
    recomputePortfolio();
    renderSummaryCards();
    if (state.currentStep >= 3) renderPortfolioResults();
    return;
  }

  const catalog = getEffectiveCatalog().map(m => ({ ...m }));
  state.sites = state.sites.map(site => ensureSiteIdentity(computeSite(site, catalog.map(item => ({ ...item })) )));
  recomputePortfolio();
  renderSitesList();
  renderSummaryCards();
  if (state.currentStep >= 3) renderPortfolioResults();
}

function computeCurrentSite() {
  readCurrentSiteFields();
  state.currentSite = ensureSiteIdentity(state.currentSite);
  const chosen = getEffectiveCatalog();
  state.computedSite = computeSite(state.currentSite, chosen.map(m => ({ ...m })));
  showToast('Première lecture du site mise à jour.');
  return state.computedSite;
}

function addCurrentSite() {
  const computed = ensureSiteIdentity(computeCurrentSite());
  const existingIndex = state.sites.findIndex(s => s.siteId === computed.siteId);
  if (existingIndex >= 0) state.sites[existingIndex] = computed;
  else state.sites.push(computed);
  recomputePortfolio();
  renderSitesList();
  renderSummaryCards();
  showToast(existingIndex >= 0 ? 'Site mis à jour dans l’analyse.' : 'Site ajouté au portefeuille.');
}

function renderSitesList() {
  const root = $('#portfolioSitesList');
  root.innerHTML = '';

  if (!state.sites.length) {
    const empty = document.createElement('div');
    empty.className = 'site-row';
    const wrapper = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = 'Aucun site ajouté';
    const note = document.createElement('span');
    note.textContent = 'Ajoutez un premier site pour construire le portefeuille.';
    wrapper.append(title, note);
    empty.appendChild(wrapper);
    root.appendChild(empty);
    $('#siteCountPill').textContent = '0 site';
    return;
  }

  state.sites.forEach((site, idx) => {
    const row = document.createElement('div');
    row.className = 'site-row';
    const priority = site.leadScore >= 80 ? 'high' : site.leadScore >= 55 ? 'medium' : 'low';

    const left = document.createElement('div');
    const title = document.createElement('b');
    title.textContent = site.name || `Site ${idx + 1}`;
    const meta = document.createElement('span');
    meta.textContent = `${Math.round(site.surface).toLocaleString('fr-FR')} m² · ROI ${site.roi != null ? site.roi.toFixed(1).replace('.', ',') + ' ans' : 'n/d'} · ${euro(site.savingsEur || 0)}/an · Fiabilité ${site.reliabilityScore || 0}/100`;
    left.append(title, meta);

    const right = document.createElement('div');
    right.style.display = 'flex';
    right.style.gap = '8px';
    right.style.flexWrap = 'wrap';
    right.style.alignItems = 'center';

    const tag = document.createElement('span');
    tag.className = `tag ${priority}`;
    tag.textContent = `${site.leadScore}/100`;

    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn-light btn-sm';
    editBtn.type = 'button';
    editBtn.dataset.edit = site.siteId;
    editBtn.textContent = 'Éditer';

    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'btn btn-light btn-sm';
    deleteBtn.type = 'button';
    deleteBtn.dataset.delete = site.siteId;
    deleteBtn.textContent = 'Supprimer';

    right.append(tag, editBtn, deleteBtn);
    row.append(left, right);
    root.appendChild(row);
  });

  $('#siteCountPill').textContent = `${state.sites.length} site${state.sites.length > 1 ? 's' : ''}`;

  root.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => {
    const site = state.sites.find(entry => entry.siteId === btn.dataset.edit);
    if (!site) return;
    state.currentSite = {
      siteId: site.siteId,
      name: site.name || '',
      segment: site.segment || 'tertiaire',
      usage: site.usage || 'bureaux',
      surface: site.surface || 0,
      act: site.act || 0,
      target: site.target || 0,
      price: site.price || 0,
      co2: site.co2 || 0,
      gtb: site.gtb || 'non',
      dataQuality: site.dataQuality || 'moyenne',
      projectIntent: site.projectIntent || 'aucune',
      aidesPct: site.aidesPct || 0
    };
    syncSiteFields();
    setStep(1);
  }));

  root.querySelectorAll('[data-delete]').forEach(btn => btn.addEventListener('click', () => {
    state.sites = state.sites.filter(entry => entry.siteId !== btn.dataset.delete);
    recomputePortfolio();
    renderSitesList();
    renderSummaryCards();
  }));
}

function recomputePortfolio() {
  state.portfolioResult = computePortfolio(state.sites);
}

function renderSummaryCards() {
  const p = state.portfolioResult || computePortfolio(state.sites);
  $('#summarySites').textContent = String(p.siteCount || 0);
  $('#summarySurface').textContent = `${Math.round(p.totalSurface || 0).toLocaleString('fr-FR')} m²`;
  $('#summaryPotential').textContent = p.siteCount ? (p.avgLead >= 80 ? 'Priorité élevée' : p.avgLead >= 55 ? 'À structurer rapidement' : 'À qualifier') : 'À construire';
}

function renderPortfolioResults() {
  recomputePortfolio();
  const p = state.portfolioResult;
  const readout = buildPortfolioReadout(p);
  const score = Math.round(p.avgLead || 0);
  $('#portfolioHeadline').textContent = !p.siteCount ? 'Votre synthèse portefeuille apparaîtra ici.' : p.status === 'prioritaire' ? 'Votre portefeuille appelle une priorisation rapide des premières actions BACS.' : p.status === 'à traiter' ? 'Votre portefeuille nécessite un cadrage des arbitrages BACS à court terme.' : 'Votre portefeuille peut être structuré progressivement.';
  $('#portfolioLead').textContent = readout.join(' ');
  $('#portfolioScore').textContent = String(score);
  $('#scoreRing').style.background = `radial-gradient(closest-side, white 75%, transparent 76% 100%), conic-gradient(var(--brand) 0 ${score}%, #e6eee9 ${score}% 100%)`;
  $('#scoreComment').textContent = score >= 80 ? `Ce score synthétique traduit une priorité d’intervention élevée. Fiabilité moyenne ${Math.round(p.avgReliability || 0)}/100.` : score >= 55 ? `Ce score synthétique indique une priorité d’intervention réelle. Fiabilité moyenne ${Math.round(p.avgReliability || 0)}/100.` : `Ce score synthétique donne une première lecture à qualifier. Fiabilité moyenne ${Math.round(p.avgReliability || 0)}/100.`;
  $('#portfolioStatusPill').textContent = p.status || 'Synthèse';
  $('#kpiSites').textContent = String(p.siteCount || 0);
  $('#kpiSurface').textContent = `${Math.round(p.totalSurface || 0).toLocaleString('fr-FR')} m²`;
  $('#kpiCapex').textContent = euro(p.totalCapex || 0);
  $('#kpiSavings').textContent = euro(p.totalSavings || 0);
  $('#kpiRoi').textContent = p.roi != null ? `${p.roi.toFixed(1).replace('.', ',')} ans` : '—';
  $('#kpiCo2').textContent = `${Math.round((p.totalCo2 || 0) / 1000).toLocaleString('fr-FR')} t`;

  const rankingRoot = $('#rankingList');
  rankingRoot.innerHTML = '';
  (p.ranking || []).forEach(site => {
    const priority = site.leadScore >= 80 ? 'high' : site.leadScore >= 55 ? 'medium' : 'low';
    const row = document.createElement('div');
    row.className = 'site-row';
    row.innerHTML = `<div><b>${escapeHtml(site.name || 'Sans nom')}</b><span>${escapeHtml(site.usage || 'Usage')} · ${Math.round(site.surface).toLocaleString('fr-FR')} m² · ${euro(site.savingsEur || 0)}/an · Fiabilité ${site.reliabilityScore || 0}/100</span></div><span class="tag ${priority}">${site.leadScore}/100</span>`;
    rankingRoot.appendChild(row);
  });
  if (!p.ranking?.length) rankingRoot.innerHTML = '<div class="site-row"><div><b>Aucun résultat</b><span>Ajoutez des sites pour afficher un classement.</span></div></div>';

  const topActionsRoot = $('#topActionsList');
  topActionsRoot.innerHTML = '';
  const allActions = (p.ranking || []).flatMap(site => (site.topActions || []).map(action => ({ ...action, siteName: site.name })));
  const deduped = allActions.sort((a, b) => b.score - a.score).slice(0, 3);
  deduped.forEach(action => {
    const item = document.createElement('div');
    item.className = 'action-item';
    item.innerHTML = `<b>${escapeHtml(action.label)} — ${escapeHtml(action.siteName || 'Site')}</b><span>Priorité ${action.score}/100 · ROI ${Number.isFinite(action.payback) ? action.payback.toFixed(1).replace('.', ',') + ' ans' : 'n/d'} · Gain ${action.gainPct}% · ${escapeHtml(action.rationale || 'levier à étudier')}</span>`;
    topActionsRoot.appendChild(item);
  });
  if (!deduped.length) topActionsRoot.innerHTML = '<div class="action-item"><b>Aucune action affichée</b><span>Calculez au moins un site pour afficher des actions prioritaires.</span></div>';

  const salesRoot = $('#salesReadout');
  salesRoot.innerHTML = '';
  const salesLines = (p.ranking || []).length ? buildSalesReadout(p.ranking[0]).concat(readout) : ['Ajoutez des sites puis calculez pour générer une première lecture de cadrage.'];
  salesLines.forEach(line => {
    const item = document.createElement('div');
    item.className = 'action-item';
    item.innerHTML = `<span>${escapeHtml(line)}</span>`;
    salesRoot.appendChild(item);
  });
}

function syncContactFields() {
  $('#contactName').value = state.contact.name || '';
  $('#contactEmail').value = state.contact.email || '';
  $('#contactPhone').value = state.contact.phone || '';
  $('#contactCompany').value = state.contact.company || '';
  $('#contactMessage').value = state.contact.message || '';
}

function readContactFields() {
  state.contact = {
    name: $('#contactName').value.trim(),
    email: $('#contactEmail').value.trim(),
    phone: $('#contactPhone').value.trim(),
    company: $('#contactCompany').value.trim(),
    message: $('#contactMessage').value.trim()
  };
}

function validateStep(step) {
  if (step === 0) {
    readPortfolioFields();
    if (!state.portfolio.name) { showToast('Renseignez un nom de portefeuille.'); return false; }
  }
  if (step === 1) {
    if (!state.sites.length) { showToast('Ajoutez au moins un site au portefeuille.'); return false; }
  }
  if (step === 3) {
    if (!state.portfolioResult?.siteCount) { showToast('Aucun résultat portefeuille à exporter.'); return false; }
  }
  return true;
}

function canAccessStep(targetStep) {
  for (let step = 0; step < targetStep; step += 1) {
    if (!validateStep(step)) return false;
  }
  return true;
}

function scrollToWizard() { $('#wizardSection').scrollIntoView({ behavior: 'smooth', block: 'start' }); }

function loadDemo() {
  state.portfolio = { name: 'Patrimoine tertiaire — exemple', customerType: 'tertiaire', targetYear: '2030', objective: 'strategie' };
  state.catalog.forEach((m, idx) => { m.selected = idx < 6; });
  const demoCatalog = getEffectiveCatalog().map(m => ({ ...m }));
  state.sites = [
    ensureSiteIdentity(computeSite({ name: 'Site A — Bureaux', segment: 'tertiaire', usage: 'bureaux', surface: 4500, act: 820000, target: 560000, price: 0.18, co2: 0.204, gtb: 'non', dataQuality: 'faible', projectIntent: 'travaux_12m', aidesPct: 20 }, demoCatalog.map(m => ({ ...m })))),
    ensureSiteIdentity(computeSite({ name: 'Site B — Enseignement', segment: 'public', usage: 'enseignement', surface: 6200, act: 1100000, target: 760000, price: 0.16, co2: 0.055, gtb: 'partielle', dataQuality: 'moyenne', projectIntent: 'travaux_24m', aidesPct: 25 }, demoCatalog.map(m => ({ ...m })))),
    ensureSiteIdentity(computeSite({ name: 'Site C — Santé', segment: 'tertiaire', usage: 'sante', surface: 2800, act: 510000, target: 410000, price: 0.19, co2: 0.204, gtb: 'complete', dataQuality: 'bonne', projectIntent: 'audit', aidesPct: 15 }, demoCatalog.map(m => ({ ...m }))))
  ];
  syncPortfolioFields();
  renderCatalog();
  renderSitesList();
  renderSummaryCards();
  recomputePortfolio();
  renderPortfolioResults();
  showToast('Exemple de portefeuille chargé.');
  setStep(3);
}

async function handleSendLead() {
  readContactFields();
  if (!state.portfolioResult?.siteCount) { showToast('Calculez d’abord un portefeuille avant l’envoi.'); return; }
  if (!state.contact.name || !state.contact.email) { showToast('Renseignez au moins le nom et l’email.'); return; }
  if (!$('#consent').checked) { showToast('Merci de cocher le consentement RGPD.'); return; }
  const payload = buildPayload({ contact: state.contact, portfolio: { ...state.portfolioResult, name: state.portfolio.name }, topSite: state.portfolioResult?.ranking?.[0] });
  const btn = $('#sendLeadBtn');
  btn.disabled = true;
  btn.textContent = 'Envoi en cours…';
  try {
    const result = await sendLead(payload);
    if (result?.mode === 'mailto') {
      btn.textContent = 'Email prérempli ✔';
      showToast('Votre client mail a été ouvert avec le message prérempli.');
      setTimeout(() => {
        btn.disabled = false;
        btn.textContent = 'Envoyer ma demande';
      }, 1200);
    } else {
      btn.textContent = 'Envoyé ✔';
      showToast('Votre demande a bien été prise en compte.');
    }
  } catch (e) {
    btn.disabled = false;
    btn.textContent = 'Envoyer ma demande';
    showToast('Erreur d’envoi. Vérifiez votre connexion.');
  }
}

async function handleExportPdf() {
  if (!state.portfolioResult?.siteCount) { showToast('Aucun portefeuille à exporter.'); return; }
  try {
    await exportPortfolioPdf({
      portfolioName: state.portfolio.name,
      portfolio: state.portfolioResult
    });
  } catch (error) {
    console.error(error);
    showToast('L’export PDF a échoué.');
  }
}

function resetAll() {
  state.currentStep = 0;
  state.portfolio = { name: '', customerType: 'tertiaire', targetYear: '2030', objective: 'economies' };
  state.currentSite = { siteId: null, name: '', segment: 'tertiaire', usage: 'bureaux', surface: 2400, act: 420000, target: 290000, price: 0.18, co2: 0.204, gtb: 'non', dataQuality: 'moyenne', projectIntent: 'aucune', aidesPct: 20 };
  state.catalog = cloneCatalog();
  state.sites = [];
  state.computedSite = null;
  state.portfolioResult = null;
  state.contact = { name: '', email: '', phone: '', company: '', message: '' };
  clearState();
  $('#consent').checked = false;
  syncPortfolioFields();
  syncSiteFields();
  renderCatalog();
  renderSitesList();
  renderSummaryCards();
  setStep(0);
  showToast('Pré-diagnostic réinitialisé.');
}

function persist() {
  saveState({
    currentStep: state.currentStep,
    portfolio: state.portfolio,
    currentSite: state.currentSite,
    catalog: state.catalog,
    sites: state.sites,
    contact: state.contact
  });
}

function restore() {
  const saved = loadState();
  if (!saved) { showToast('Aucune sauvegarde locale.'); return; }

  state.currentStep = Number.isFinite(saved.currentStep) ? saved.currentStep : 0;
  state.portfolio = { ...state.portfolio, ...(saved.portfolio || {}) };
  state.currentSite = ensureSiteIdentity({ ...state.currentSite, ...(saved.currentSite || {}) });
  const baseCatalog = cloneCatalog();
  if (Array.isArray(saved.catalog) && saved.catalog.length) {
    const selectedMap = new Map(saved.catalog.map(item => [item.id, !!item.selected]));
    state.catalog = baseCatalog.map(item => ({ ...item, selected: selectedMap.has(item.id) ? selectedMap.get(item.id) : item.selected }));
  } else {
    state.catalog = baseCatalog;
  }
  state.contact = { ...state.contact, ...(saved.contact || {}) };

  const catalogForSites = state.catalog.map(item => ({ ...item }));
  state.sites = Array.isArray(saved.sites)
    ? saved.sites
        .map(site => ensureSiteIdentity({ ...site }))
        .map(site => computeSite(site, catalogForSites.map(item => ({ ...item }))))
    : [];

  syncPortfolioFields();
  syncSiteFields();
  renderCatalog();
  recomputePortfolio();
  renderSitesList();
  renderSummaryCards();
  renderPortfolioResults();
  syncContactFields();
  setStep(state.currentStep || 0);
  showToast('Sauvegarde restaurée.');
}

function bindEvents() {
  ['#heroCalendlyBtn', '#hubCalendlyBtn', '#calendlyBtn'].forEach(selector => {
    const link = $(selector);
    if (link) link.setAttribute('href', APP_CONFIG.calendlyUrl);
  });

  safeBind('#scrollToWizard', 'click', scrollToWizard);
  safeBind('#hubStart', 'click', scrollToWizard);
  safeBind('#loadDemo', 'click', loadDemo);
  safeBind('#computeSiteBtn', 'click', computeCurrentSite);
  safeBind('#addSiteBtn', 'click', addCurrentSite);
  safeBind('#nextBtn', 'click', () => { if (validateStep(state.currentStep)) setStep(state.currentStep + 1); });
  safeBind('#prevBtn', 'click', () => setStep(state.currentStep - 1));
  safeBind('#resetBtn', 'click', resetAll);
  safeBind('#saveLocalBtn', 'click', () => { readPortfolioFields(); readCurrentSiteFields(); readContactFields(); persist(); showToast('Sauvegarde locale effectuée.'); });
  safeBind('#restoreLocalBtn', 'click', restore);
  safeBind('#exportPdfBtn', 'click', handleExportPdf);
  safeBind('#sendLeadBtn', 'click', handleSendLead);

  $$('#wizardSteps .step').forEach((step, i) => step.addEventListener('click', () => {
    if (i <= state.currentStep || canAccessStep(i)) setStep(i);
  }));
}

function init() {
  syncPortfolioFields();
  syncSiteFields();
  renderCatalog();
  recomputePortfolio();
  renderSitesList();
  renderSummaryCards();
  setStep(0);
  bindEvents();
}

init();


})();
