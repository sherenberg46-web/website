import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getCollectionBySlug } from '@/lib/api';
import { ProductGrid } from '@/components/products/ProductGrid';
import { ScrollReveal } from '@/components/ui/ScrollReveal';
import Link from 'next/link';

export const revalidate = 300;

interface Props { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const col = await getCollectionBySlug(slug);
    return { title: col.title, description: col.description ?? undefined };
  } catch {
    return { title: 'Подборка' };
  }
}

// Переопределение названий подборок для сайта
const TITLE_OVERRIDES: Record<string, string> = {
  'ps-plus-top': 'Топ игр по подписке PS Plus',
};

export default async function CollectionPage({ params }: Props) {
  const { slug } = await params;
  let collection;
  try {
    collection = await getCollectionBySlug(slug);
  } catch {
    notFound();
  }
  const title = TITLE_OVERRIDES[slug] ?? collection.title;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      <nav className="flex items-center gap-2 text-sm text-text-secondary mb-8">
        <Link href="/" className="hover:text-text-primary">Главная</Link>
        <span>/</span>
        <span className="text-text-primary">{title}</span>
      </nav>
      <ScrollReveal>
        <h1 className="text-4xl font-bold mb-4">{title}</h1>
        {collection.description && (
          <p className="text-text-secondary mb-8 max-w-2xl">{collection.description}</p>
        )}
      </ScrollReveal>
      <ProductGrid products={collection.products ?? []} />
    </div>
  );
}
