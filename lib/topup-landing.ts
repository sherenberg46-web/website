export const TOPUP_LANDINGS = {
  turkey: {code:'TR',country:'Турция',currency:'лирах',iso:'TRY',account:'турецкого',title:'Пополнение PSN Турция — коды в лирах в Беларуси',description:'Карты пополнения турецкого PlayStation Store в лирах (TRY). Выберите номинал и узнайте цену в BYN.',tip:'Для покупки игры в турецком PS Store можно сложить несколько номиналов. Проверьте стоимость игры в TRY и текущий остаток кошелька перед покупкой кодов.'},
  ukraine: {code:'UA',country:'Украина',currency:'гривнах',iso:'UAH',account:'украинского',title:'Пополнение PSN Украина — карты в гривнах в Беларуси',description:'Коды пополнения украинского PlayStation Store в гривнах (UAH). Номиналы и цены в BYN для украинского аккаунта.',tip:'Проверьте, что страна аккаунта — Украина, а цена выбранной игры указана в гривнах. Для покупки кода учитывайте остаток средств на украинском кошельке.'},
  poland: {code:'PL',country:'Польша',currency:'злотых',iso:'PLN',account:'польского',title:'Пополнение PSN Польша — карты в злотых в Беларуси',description:'Коды пополнения польского PlayStation Store в злотых (PLN). Выберите карту для польского аккаунта, цены в BYN.',tip:'Код в злотых предназначен для польского аккаунта PSN. Если интерфейс консоли на другом языке, это не меняет страну аккаунта и совместимость кода.'},
  india: {code:'IN',country:'Индия',currency:'рупиях',iso:'INR',account:'индийского',title:'Пополнение PSN Индия — карты в рупиях в Беларуси',description:'Карты пополнения индийского PlayStation Store в рупиях (INR). Выберите нужный номинал для индийского аккаунта, цены в BYN.',tip:'Проверьте индийский регион аккаунта и сумму покупки в INR. Коды в рупиях нельзя использовать для кошельков других стран.'}
} as const;
export type TopupLandingSlug = keyof typeof TOPUP_LANDINGS;
export function isTopupLanding(slug:string): slug is TopupLandingSlug {
  return Object.prototype.hasOwnProperty.call(TOPUP_LANDINGS,slug);
}
