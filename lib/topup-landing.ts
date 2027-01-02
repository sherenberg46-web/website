/**
 * Как пополняется кошелёк — правило магазина от 02.01.2027:
 *
 * Украина — менеджер заходит в аккаунт покупателя, нужны почта и пароль;
 * Турция, Польша, Индия — присылаем код, входить в аккаунт не нужно.
 *
 * То же самое отвечает консультант Макс: backend/shop_facts.py в tg-shop.
 * Меняете здесь — меняйте и там.
 */
export function isUkraineTopup(title: string): boolean {
  return /гривен|грн|store ua|ukraine|\buah\b/i.test(title);
}

/** Страна аккаунта для карты пополнения. */
export interface TopupCountry {
  /** «Турция (TR)» — строка у цены и в характеристиках. */
  label: string;
  /** «Турции» — «аккаунт региона Турции». */
  genitive: string;
}

/**
 * Страна карты пополнения PSN — по валюте в названии.
 *
 * В базе у всех карт region=UA, а регион, выбранный посетителем на сайте,
 * говорит о каталоге, а не о карте. Не узнали валюту (например, Steam) — null,
 * и карточка ведёт себя как раньше.
 */
export function topupCountry(title: string): TopupCountry | null {
  if (isUkraineTopup(title)) return { label: 'Украина (UA)', genitive: 'Украины' };
  if (/лир|store tl|\btry\b/i.test(title)) return { label: 'Турция (TR)', genitive: 'Турции' };
  if (/злот|\bpln\b/i.test(title)) return { label: 'Польша (PL)', genitive: 'Польши' };
  if (/рупи|\binr\b/i.test(title)) return { label: 'Индия (IN)', genitive: 'Индии' };
  return null;
}

export const TOPUP_LANDINGS = {
  turkey: {code:'TR',country:'Турция',currency:'лирах',iso:'TRY',account:'турецкого',title:'Пополнение PSN Турция — коды в лирах в Беларуси',description:'Карты пополнения турецкого PlayStation Store в лирах (TRY). Выберите номинал и узнайте цену в BYN.',tip:'Для покупки игры в турецком PS Store можно сложить несколько номиналов. Проверьте стоимость игры в TRY и текущий остаток кошелька перед покупкой кодов.'},
  ukraine: {code:'UA',country:'Украина',currency:'гривнах',iso:'UAH',account:'украинского',title:'Пополнение PSN Украина в гривнах в Беларуси',description:'Пополнение кошелька украинского PlayStation Store в гривнах (UAH): менеджер входит в аккаунт и зачисляет сумму. Номиналы и цены в BYN.',tip:'Проверьте, что страна аккаунта — Украина, а цена выбранной игры указана в гривнах. Выбирая сумму, учитывайте остаток средств на украинском кошельке.'},
  poland: {code:'PL',country:'Польша',currency:'злотых',iso:'PLN',account:'польского',title:'Пополнение PSN Польша — карты в злотых в Беларуси',description:'Коды пополнения польского PlayStation Store в злотых (PLN). Выберите карту для польского аккаунта, цены в BYN.',tip:'Код в злотых предназначен для польского аккаунта PSN. Если интерфейс консоли на другом языке, это не меняет страну аккаунта и совместимость кода.'},
  india: {code:'IN',country:'Индия',currency:'рупиях',iso:'INR',account:'индийского',title:'Пополнение PSN Индия — карты в рупиях в Беларуси',description:'Карты пополнения индийского PlayStation Store в рупиях (INR). Выберите нужный номинал для индийского аккаунта, цены в BYN.',tip:'Проверьте индийский регион аккаунта и сумму покупки в INR. Коды в рупиях нельзя использовать для кошельков других стран.'}
} as const;
export type TopupLandingSlug = keyof typeof TOPUP_LANDINGS;
export function isTopupLanding(slug:string): slug is TopupLandingSlug {
  return Object.prototype.hasOwnProperty.call(TOPUP_LANDINGS,slug);
}
