// Publication dates verified from the 2026-11-29 production release.
// Do not invent dates for earlier guides; add them after checking history.
export const guidePublished: Record<string, string> = {
  'kak-popolnit-psn-turciya-v-belarusi': '2026-11-29',
  'kak-kupit-ps-plus-v-belarusi': '2026-11-29',
  'ps-plus-essential-extra-deluxe': '2026-11-29',
  'kak-kupit-gta-6-v-belarusi': '2026-11-29',
  'psn-ukraina-ili-turciya': '2026-11-29',
};

/** Дата последней заметной правки текста. Ставим только при настоящей правке. */
export const guideUpdated: Record<string, string> = {
  'kak-kupit-gta-6-v-belarusi': '2026-12-27',
};

export const guideRelated: Record<string, string[]> = {
  'kak-kupit-igru-ps5-v-belarusi': ['kak-oplatit-igry-cherez-erip', 'psn-ukraina-ili-turciya', 'kak-kupit-ps-plus-v-belarusi', 'kak-kupit-gta-6-v-belarusi'],
  'kak-oplatit-igry-cherez-erip': ['kak-kupit-igru-ps5-v-belarusi', 'kak-kupit-ps-plus-v-belarusi', 'kak-popolnit-psn-turciya-v-belarusi'],
  'region-ua-akkaunt-playstation': ['psn-ukraina-ili-turciya', 'kak-kupit-igru-ps5-v-belarusi', 'kak-kupit-ps-plus-v-belarusi'],
  'kak-popolnit-psn-turciya-v-belarusi': ['psn-ukraina-ili-turciya', 'kak-oplatit-igry-cherez-erip', 'kak-kupit-igru-ps5-v-belarusi'],
  'kak-kupit-ps-plus-v-belarusi': ['ps-plus-essential-extra-deluxe', 'kak-oplatit-igry-cherez-erip', 'psn-ukraina-ili-turciya'],
  'ps-plus-essential-extra-deluxe': ['kak-kupit-ps-plus-v-belarusi', 'psn-ukraina-ili-turciya', 'region-ua-akkaunt-playstation'],
  'kak-kupit-gta-6-v-belarusi': ['kak-kupit-igru-ps5-v-belarusi', 'kak-oplatit-igry-cherez-erip', 'psn-ukraina-ili-turciya'],
  'psn-ukraina-ili-turciya': ['region-ua-akkaunt-playstation', 'kak-popolnit-psn-turciya-v-belarusi', 'kak-kupit-ps-plus-v-belarusi'],
};

// Targeted snippet experiment based on GSC queries, 2026-10-30–2026-11-26.
export const guideMetadataOverrides: Record<string, { title: string; description: string }> = {
  'region-ua-akkaunt-playstation': {
    title: 'Как создать украинский аккаунт PS5 и PS4 в Беларуси',
    description: 'Пошаговая инструкция по регистрации украинского аккаунта PSN (UA) на PS5 и PS4: выбор страны, проверка региона и пополнение кошелька в гривнах.',
  },
};
