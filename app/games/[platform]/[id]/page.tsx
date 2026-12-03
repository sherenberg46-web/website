import { CurrencyPrice } from '@/components/currency/CurrencyPrice';
import type { Metadata } from 'next';
import { jsonLd as safeJsonLd } from '@/lib/json-ld';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import clsx from 'clsx';
import { Star } from 'lucide-react';
import {
  getProductById,
  getProductEditions,
  getProductDlc,
  getProducts,
  getProductReviews,
  getStoreReviews,
  normalizeImageUrl,
} from '@/lib/api';
import { getRegion } from '@/lib/region-server';
import { getSiteUrl } from '@/lib/site-url';
import { gamePath, platformSlug, isPlatformSegment, parseGameRouteId } from '@/lib/product-url';
import { AddToCart } from '@/components/products/AddToCart';
import { GameDescription } from '@/components/products/GameDescription';
import { KeyFacts } from '@/components/products/KeyFacts';
import { ProductFaq } from '@/components/products/ProductFaq';
import { productFaq } from '@/lib/product-faq';
import { productSeoDescription, productSeoTitle } from '@/lib/seo';
import { canPublishDirectOffer, isTopupOnlyGame } from '@/lib/catalog-seo';
import { languageInfo } from '@/lib/languages';
import { ReviewForm } from '@/components/products/ReviewForm';
import { TrackView } from '@/components/products/TrackView';
import { ProductGrid } from '@/components/products/ProductGrid';
import { TrTopupOffer } from '@/components/products/TrTopupOffer';
import { Badge } from '@/components/ui/Badge';
import { FitImage } from '@/components/ui/FitImage';
import { GameCover } from '@/components/products/GameCover';
import { BackButton } from '@/components/ui/BackButton';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ platform: string; id: string }>;
}

const PLATFORM_LABEL: Record<string, string> = {
  ps: 'PlayStation',
  xbox: 'Xbox',
  steam: 'Steam',
};

function requireGameId({ platform, id }: Awaited<Props['params']>): number {
  const gameId = parseGameRouteId(id);
  if (!isPlatformSegment(platform) || gameId === null) notFound();
  return gameId;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = requireGameId(await params);
  try {
    const product = await getProductById(id);
    const imageUrl = normalizeImageUrl(product.image_url);
    const title = product.title;
    // Заголовок и описание собираем коммерчески — см. lib/seo.ts. Раньше в
    // заголовке стояло голое название игры, а в описании — первые 160 знаков
    // сюжета из PS Store, где нет ни цены, ни того, что игру можно купить.
    const topupOnly = isTopupOnlyGame(product, await getRegion());
    const seoTitle = topupOnly ? `${title} — PS Store Турция` : productSeoTitle(title, product.platform);
    const desc = topupOnly ? `${title} для PlayStation: цена в турецких лирах, подбор кодов PSN и оплата пополнения в BYN.`.slice(0,160) : productSeoDescription({
      title,
      platform: product.platform,
      price: product.price_byn,
      isPreorder: product.is_preorder,
      description: product.description,
    });

    // Каноничный адрес карточки. Без него товар, открытый из каталога с
    // фильтром или из поиска, выглядит для робота как отдельная страница
    // с тем же содержимым, и вес размазывается по дублям.
    //
    // Отдельный случай — версии одной игры для разных регионов. Турецкая и
    // украинская карточки различаются только ценой, но лежат по разным
    // адресам; таких пар в каталоге почти двадцать тысяч. canonical_id
    // приходит с сервера и указывает на украинскую — основную.
    //
    // Платформу в адрес берём из самого товара, а не из сегмента адреса:
    // так canonical не зависит от того, по какому платформенному пути
    // карточку открыли.
    const canonicalPath = gamePath(product.canonical_id ?? id, product.platform);

    return {
      title: seoTitle,
      description: desc,
      alternates: { canonical: canonicalPath },
      openGraph: {
        url: canonicalPath,
        title: `${seoTitle} | GAME STORE`,
        description: desc,
        images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
        type: 'website',
      },
      twitter: {
        card: 'summary_large_image',
        title: seoTitle,
        description: desc,
        images: [imageUrl],
      },
    };
  } catch (err) {
    // Раньше любая ошибка (в том числе сетевой сбой или таймаут бэкенда)
    // тихо подменялась заголовком «Игра не найдена» без canonical и без
    // robots. Для существующего товара, у которого просто не успел
    // ответить API, это лживые метаданные: сама страница рендерится и
    // отдаёт 200 (см. обработку ошибок в GamePage ниже), а Google в этот
    // конкретный обход получал страницу без <link rel=canonical> — отсюда
    // «канонический вариант не выбран пользователем» в Search Console.
    //
    // Настоящее «не найдено» — только при 404 от API. Реагируем так же,
    // как GamePage: notFound() сам проставляет noindex для 404-страницы.
    // Любую другую ошибку пробрасываем дальше, чтобы Next не выдумывал
    // метаданные для страницы, которая на самом деле существует.
    if ((err as { status?: number }).status === 404) notFound();
    throw err;
  }
}

export default async function GamePage({ params }: Props) {
  const id = requireGameId(await params);
  const region = await getRegion();

  let product, editions, dlc;
  try {
    [product, editions, dlc] = await Promise.all([
      getProductById(id),
      getProductEditions(id, region),
      getProductDlc(id),
    ]);
  } catch (err) {
    // Настоящее «не найдено» — только при 404 от API.
    // Прочие сбои отдаём в error.tsx, а не маскируем под 404.
    if ((err as { status?: number }).status === 404) notFound();
    throw err;
  }

  // Отзывы покупателей (только одобренные) — для честной разметки Google.
  // Отдельно об игре и отдельно о магазине: первые бывают редко и только у
  // известных игр, вторые одни на весь магазин и отвечают на другой вопрос —
  // не «хорошая ли игра», а «дойдёт ли до меня код».
  const langs = languageInfo(product.lang_audio, product.lang_subs);

  // Покупку закрываем по региону самого товара, а не по cookie: так TR-игра
  // недоступна и по прямой ссылке (поисковик, пересланный URL), даже если у
  // посетителя выбран украинский регион.
  const trGameBlocked = isTopupOnlyGame(product, region);

  // Похожие: тот же жанр, регион обязателен (иначе дубли), сортировка по рейтингу
  const mainGenre = product.genre?.split(',')[0]?.trim();
  const similarPromise = getProducts({
    genre: mainGenre || undefined,
    product_type: 'game',
    sort: 'rating',
    region,
    limit: 12,
  })
    .then((ps) => ps.filter((p) => p.id !== id).slice(0, 6))
    .catch(() => []);
  // Independent secondary catalogue data: run together, without changing prices or cache TTLs.
  const [reviews, storeReviews, similar] = await Promise.all([
    getProductReviews(id),
    getStoreReviews(),
    similarPromise,
  ]);

  const imageUrl = normalizeImageUrl(product.image_url);
  const platforms = product.platform?.split(',').map((p) => p.trim()) ?? [];
  const cleanDescription = product.description?.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '');

  // Считаем на запрос, а не на импорт: RAILWAY_PUBLIC_DOMAIN живёт в
  // окружении контейнера, на этапе сборки его ещё нет (см. lib/site-url.ts).
  const siteUrl = getSiteUrl();
  // Для версии другого региона ссылаемся на основную карточку — см. пояснение
  // в generateMetadata. Разметка и <link rel=canonical> должны совпадать,
  // иначе поисковик получает два противоречащих указания.
  const canonical = `${siteUrl}${gamePath(product.canonical_id ?? product.id, product.platform)}`;

  const platformSeg = platformSlug(product.platform);
  const platformLabel = PLATFORM_LABEL[platformSeg] ?? 'PlayStation';
  const platformListPath = `/games/${platformSeg}`;

  // Описание для разметки. Если своего описания у товара нет — подставляем
  // осмысленный запасной вариант, а не пустоту: Google для «данных о товарах
  // продавца» требует непустое поле description. Текст правдивый (название,
  // платформа, суть предложения), никакой накрутки.
  const ldDescription =
    cleanDescription && cleanDescription.trim().length > 0
      ? cleanDescription.trim()
      : trGameBlocked ? `${product.title} для ${platformLabel} — покупка в турецком PS Store после пополнения кошелька PSN.` : `${product.title} для ${platformLabel} — цифровая игра для PlayStation. Быстрая доставка на аккаунт, оплата в BYN.`;

  // Разметка товара для поисковиков.
  //
  // aggregateRating и review добавляем ТОЛЬКО когда есть настоящие отзывы,
  // одобренные модератором (их отдаёт бэкенд, поле count). Никаких выдуманных
  // счётчиков: раньше здесь стоял `reviewCount: 10` из головы, а придуманные
  // отзывы в структурированных данных — прямое нарушение правил Google, за
  // которое наказывают весь сайт. Нет отзывов — нет и блока: это законно,
  // Google считает поля рекомендательными.
  const ratingLd =
    reviews.count > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: reviews.average,
            reviewCount: reviews.count,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.items.slice(0, 20).map((r) => ({
            '@type': 'Review',
            author: { '@type': 'Person', name: r.author_name || 'Покупатель' },
            reviewRating: {
              '@type': 'Rating',
              ratingValue: r.rating,
              bestRating: 5,
              worstRating: 1,
            },
            ...(r.text ? { reviewBody: r.text } : {}),
            ...(r.created_at ? { datePublished: r.created_at.slice(0, 10) } : {}),
          })),
        }
      : {};

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    description: ldDescription,
    image: imageUrl,
    sku: String(product.id),
    url: canonical,
    brand: { '@type': 'Brand', name: 'PlayStation' },
    ...(platforms.length ? { gamePlatform: platforms } : {}),
    ...ratingLd,
    ...(canPublishDirectOffer(product, region) ? { offers: {
      '@type': 'Offer',
      url: canonical,
      price: product.price_byn,
      priceCurrency: 'BYN',
      availability: product.is_preorder
        ? 'https://schema.org/PreOrder'
        : 'https://schema.org/InStock',
      seller: { '@type': 'Organization', name: 'GAME STORE' },
    } } : {}),
  };

  // Хлебные крошки: на странице они есть, но поисковик видит только разметку.
  // Из неё Google строит путь «gamesstore.by › Каталог › PlayStation › Игра»
  // в выдаче вместо голого адреса.
  const breadcrumbsLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Главная', item: siteUrl },
      { '@type': 'ListItem', position: 2, name: 'Каталог', item: `${siteUrl}/games` },
      { '@type': 'ListItem', position: 3, name: platformLabel, item: `${siteUrl}${platformListPath}` },
      { '@type': 'ListItem', position: 4, name: product.title, item: canonical },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbsLd) }}
      />
      <TrackView product={product} />

      <div
        className={clsx(
          'max-w-7xl mx-auto px-4 pt-8',
          // На мобильном оставляем место под закреплённую панель покупки;
          // у TR-заблокированных товаров её нет.
          trGameBlocked ? 'pb-8' : 'pb-[6.5rem] md:pb-8'
        )}
      >
        {/* Возврат туда, откуда пришли: с карточки дополнения — обратно к
            изданиям игры, а не в общий каталог, куда ведут крошки. */}
        <div className="mb-4">
          <BackButton fallback={platformListPath} />
        </div>

        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
          <Link href="/" className="hover:text-text-primary">Главная</Link>
          <span>/</span>
          <Link href="/games" className="hover:text-text-primary">Каталог</Link>
          <span>/</span>
          <Link href={platformListPath} className="hover:text-text-primary">{platformLabel}</Link>
          <span>/</span>
          <span className="text-text-primary truncate max-w-[200px]">{product.title}</span>
        </nav>

        {/* Main layout */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 xl:gap-16">
          {/* Cover */}
          <div className="relative">
            {/* 3:4 под вертикальные обложки PS Store. В квадрате у постера
                срезало верх с логотипом и низ с возрастным рейтингом. */}
            <div className="relative aspect-[3/4] max-w-sm mx-auto lg:mx-0 rounded-card overflow-hidden bg-surface-2">
              {/* Обложка меняется вместе с выбранным изданием — см. GameCover. */}
              <GameCover productId={product.id} src={imageUrl} alt={product.title} />
              {product.discount_pct > 0 && (
                <div className="absolute top-3 left-3">
                  <Badge variant="new">-{Math.round(product.discount_pct)}%</Badge>
                </div>
              )}
              {product.is_preorder && (
                <div className="absolute top-3 right-3">
                  <Badge variant="preorder">Предзаказ</Badge>
                </div>
              )}
            </div>
          </div>

          {/* Details */}
          <div className="space-y-5">
            {/* Platforms + genre */}
            <div className="flex flex-wrap gap-2">
              {platforms.map((p) => (
                <Badge key={p} variant={p === 'PS5' ? 'ps5' : 'ps4'}>{p}</Badge>
              ))}
              {mainGenre && <Badge variant="outline">{mainGenre}</Badge>}
            </div>

            <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-text-primary">
              {product.title}
            </h1>

            {/* Мета — коротко: рейтинг и язык. Остальное — в «Характеристиках»,
                чтобы не дублировать и не оттеснять цену вниз. */}
            {(product.rating > 0 || langs.headline) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-secondary">
                {product.rating > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <Star className="w-4 h-4 text-amber-400 fill-current" />
                    <span className="text-text-primary font-medium">
                      {product.rating.toFixed(1)}
                    </span>
                    <span>/ 5.0</span>
                  </span>
                )}
                {langs.headline && (
                  <span
                    className={
                      langs.hasRussianAudio || langs.hasRussianSubs
                        ? 'text-accent font-medium'
                        : undefined
                    }
                  >
                    {langs.headline}
                  </span>
                )}
              </div>
            )}

            {/* Коммерческий блок: цена + CTA. Стоит сразу под названием —
                покупатель не должен проматывать описание, чтобы увидеть цену.
                TR-игры временно не продаём: вместо покупки — отбивка. */}
            {trGameBlocked ? (
              <TrTopupOffer priceTry={product.price_try} />
            ) : (
              <AddToCart product={product} editions={editions} region={region} />
            )}

            {/* Ключевые характеристики — компактный accordion (на десктопе
                раскрыт). Язык, регион, дата, тип — здесь, а не отдельными
                блоками над ценой. */}
            <KeyFacts
              platform={product.platform}
              genre={product.genre}
              releaseDate={product.release_date}
              region={region}
              productType={product.product_type}
              langs={langs}
              hasEditions={editions.length > 1}
            />

            {/* Описание — после коммерческого блока. Длинное сворачивается
                внутри GameDescription (текст остаётся в DOM для SEO). */}
            {cleanDescription && <GameDescription text={cleanDescription} />}
          </div>
        </div>

        {/* DLC */}
        {dlc.length > 0 && (
          <section className="mt-16">
            <h2 className="text-2xl font-bold mb-6">Дополнения (DLC)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {dlc.slice(0, 12).map((item) => {
                // Клик ведёт только внутрь каталога. В PS Store не уводим
                // никогда: там та же игра стоит других денег. Дополнение без
                // своей карточки просто не кликается.
                const card = (
                  <>
                    {item.image_url && (
                      <FitImage
                        src={normalizeImageUrl(item.image_url)}
                        alt={item.title}
                        sizes="160px"
                        className="relative aspect-[3/4] rounded-lg mb-2"
                      />
                    )}
                    <p className="text-text-secondary text-xs line-clamp-2 mb-1">{item.title}</p>
                    {item.price_byn && (
                      <p className="text-text-primary text-xs font-semibold"><CurrencyPrice byn={item.price_byn} /></p>
                    )}
                  </>
                );
                const base = 'bg-bg-card border border-border rounded-xl p-3 block';
                return item.linked_product_id ? (
                  <Link
                    key={item.id}
                    href={gamePath(item.linked_product_id, product.platform)}
                    className={`${base} transition-colors hover:border-accent/60`}
                  >
                    {card}
                  </Link>
                ) : (
                  <div key={item.id} className={base}>
                    {card}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Частые вопросы — те же, что задают менеджеру перед первой покупкой.
            Стоят выше отзывов: покупателю, который сомневается, ответ нужен
            раньше, чем чужое мнение. Разметки FAQPage здесь намеренно нет —
            один и тот же набор вопросов на сорока трёх тысячах карточек
            поисковик считает штампованной разметкой, а на главной и на
            «Как купить» она стоит по делу. */}
        <section className="mt-16">
          <h2 className="text-2xl font-bold mb-6">Частые вопросы</h2>
          <div className="max-w-3xl">
            <ProductFaq
              items={productFaq({
                region,
                isPreorder: !!product.is_preorder,
                hasEditions: editions.length > 1,
                productType: product.product_type,
                russian: !langs.known
                  ? null
                  : langs.hasRussianAudio
                    ? 'audio'
                    : langs.hasRussianSubs
                      ? 'subs'
                      : 'none',
              })}
            />
          </div>
        </section>

        {/* Отзывы о магазине.
            Стоят выше отзывов об игре и показываются всегда: на карточке
            только что появившейся игры отзывов о ней нет и взяться неоткуда,
            и покупатель видел на товаре за три сотни мёртвую строчку «Пока
            нет отзывов». О магазине же отзыв уместен на любой карточке — и
            отвечает он на тот вопрос, который человека и держит. */}
        <section className="mt-16">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-2xl font-bold">Отзывы о магазине</h2>
            {storeReviews.count > 0 && (
              <span className="flex items-center gap-1.5">
                <Star className="w-5 h-5 text-amber-400 fill-current" />
                <span className="text-text-primary font-semibold">
                  {storeReviews.average.toFixed(1)}
                </span>
                <span className="text-text-secondary text-sm">· {storeReviews.count}</span>
              </span>
            )}
          </div>

          {storeReviews.count > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 mb-6">
              {storeReviews.items.slice(0, 6).map((r) => (
                <div key={r.id} className="bg-bg-card border border-border rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-text-primary font-medium">{r.author_name}</span>
                    <span className="text-amber-400 text-sm tracking-wide">
                      {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                    </span>
                  </div>
                  {r.text && (
                    <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line">
                      {r.text}
                    </p>
                  )}
                  {r.created_at && (
                    <p className="text-text-secondary/60 text-xs mt-2">
                      {new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('ru-BY', {
                        year: 'numeric', month: 'long', day: 'numeric',
                      })}
                    </p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-text-secondary text-sm mb-6">
              Покупали у нас? Расскажите, как всё прошло — это помогает тем, кто решается
              на первую покупку.
            </p>
          )}

          <ReviewForm />
        </section>

        {/* Отзывы об игре: видимый блок под ту же разметку, что уходит в Google.
            Показываем только когда они есть — пустой блок на каждой из сорока
            трёх тысяч карточек выглядел мёртвым магазином. */}
        {reviews.count > 0 && (
        <section className="mt-16">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-2xl font-bold">Отзывы об игре</h2>
            {reviews.count > 0 && (
              <span className="flex items-center gap-1.5">
                <Star className="w-5 h-5 text-amber-400 fill-current" />
                <span className="text-text-primary font-semibold">{reviews.average.toFixed(1)}</span>
                <span className="text-text-secondary text-sm">· {reviews.count}</span>
              </span>
            )}
          </div>

          <div className="grid gap-4 sm:grid-cols-2 mb-6">
              {reviews.items.map((r) => (
                <div key={r.id} className="bg-bg-card border border-border rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-text-primary font-medium">{r.author_name}</span>
                    <span className="text-amber-400 text-sm tracking-wide">
                      {'★'.repeat(r.rating)}{'☆'.repeat(5 - r.rating)}
                    </span>
                  </div>
                  {r.text && (
                    <p className="text-text-secondary text-sm leading-relaxed whitespace-pre-line">{r.text}</p>
                  )}
                  {r.created_at && (
                    <p className="text-text-secondary/60 text-xs mt-2">
                      {new Date(r.created_at.replace(' ', 'T') + 'Z').toLocaleDateString('ru-BY', {
                        year: 'numeric', month: 'long', day: 'numeric',
                      })}
                    </p>
                  )}
                </div>
              ))}
          </div>

          <ReviewForm productId={product.id} />
        </section>
        )}

        {/* Similar */}
        {similar.length > 0 && (
          <section className="mt-16">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-2xl font-bold">Похожие игры</h2>
              <Link href="/games" className="text-accent text-sm hover:underline">
                Весь каталог
              </Link>
            </div>
            <ProductGrid products={similar} />
          </section>
        )}
      </div>
    </>
  );
}
