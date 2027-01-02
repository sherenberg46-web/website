import type { Metadata } from 'next';
import Link from 'next/link';
import { COMPANY } from '@/lib/company';
import { getSiteUrl } from '@/lib/site-url';
import { jsonLd } from '@/lib/json-ld';

/**
 * «Оплата и получение заказа».
 *
 * Способы оплаты и сроки были только внутри длинной страницы «Как купить».
 * Покупатель ищет их перед заказом отдельной страницей, и Яндекс по таким
 * страницам отличает магазин от витрины. Все условия здесь те же, что в
 * «Как купить», оферте и условиях возврата; меняются там — менять и тут.
 */
export const metadata: Metadata = {
  title: 'Оплата и доставка — игры PlayStation в Беларуси',
  description:
    'Чем оплатить игру, подписку или пополнение PSN: карта или ЕРИП, цены в BYN. Код приходит в Telegram обычно за 30 минут, по всей Беларуси.',
  alternates: { canonical: '/payment' },
};

export default function PaymentPage() {
  const siteUrl = getSiteUrl();
  const breadcrumbsLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Оплата и доставка', item: `${siteUrl}/payment` },
    ],
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbsLd) }}
      />
      <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
        <Link href="/" className="hover:text-text-primary">Главная</Link>
        <span>/</span>
        <span className="text-text-primary">Оплата и доставка</span>
      </nav>

      <h1 className="text-3xl md:text-4xl font-bold mb-8">Оплата и доставка</h1>

      <div className="prose-dark">
        <p>
          Мы продаём цифровые товары: игры, подписки и пополнение кошелька PSN. Курьер и почта
          не нужны, поэтому доставка бесплатная и одинаковая для всей Беларуси.
        </p>

        <h2>Чем оплатить</h2>
        <ul>
          <li>Перевод на карту: VISA, MasterCard, Белкарт</li>
          <li>ЕРИП</li>
        </ul>
        <p>
          Цены на сайте указаны в белорусских рублях. Сначала менеджер подтверждает заказ и
          сообщает, как оплатить, и только потом вы платите.
        </p>

        <h2>Как и когда приходит заказ</h2>
        <ul>
          <li>Код активации отправляем в Telegram или другим способом, о котором договоримся.</li>
          <li>
            Украинский кошелёк PSN пополняет менеджер через вход в ваш аккаунт: код не приходит,
            почту и пароль передаёте менеджеру после оформления заказа.
          </li>
          <li>В рабочее время, с 10:00 до 22:00, обычно около 30 минут.</li>
          <li>Ночные заказы обрабатываем с утра.</li>
          <li>Предзаказ оформляем заранее, играть можно с дня выхода игры.</li>
        </ul>

        <h2>Куда доставляем</h2>
        <p>
          По всей Беларуси: Минск, Могилёв, Гомель, Витебск, Гродно, Брест и любой другой
          город. Нужен только интернет на консоли.
        </p>

        <h2>Если что-то не так</h2>
        <p>
          Нерабочий код заменим или вернём деньги. Активированный код вернуть нельзя.
          Подробнее в <Link href="/refund">условиях возврата</Link>, а порядок покупки
          описан в разделе <Link href="/how-to-buy">«Как купить»</Link>.
        </p>

        <h2>Продавец</h2>
        <ul>
          <li>{COMPANY.legalForm} {COMPANY.fullName}, УНП {COMPANY.unp}</li>
          <li>{COMPANY.city}, {COMPANY.country}</li>
          <li>
            <a href={`tel:${COMPANY.phone}`}>{COMPANY.phoneDisplay}</a>, телефон и Viber
          </li>
          <li>{COMPANY.workHours}</li>
        </ul>
        <p>
          Все способы связи собраны в <Link href="/contacts">контактах</Link>.
        </p>
      </div>
    </div>
  );
}
