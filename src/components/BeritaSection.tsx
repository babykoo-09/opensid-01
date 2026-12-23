import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Newspaper, RotateCcw } from 'lucide-react';
import type { Article, ArticleCategory } from '../data/initialSeed';
import { formatArticleDate, formatNumberID } from '../utils/formatters';

interface BeritaSectionProps {
  articles: Article[];
  categories?: ArticleCategory[];
  selectedCategory: string;
  searchQuery: string;
  onSelectCategory?: (cat: string) => void;
  onClearFilters: () => void;
}

function ArticleThumbnail({ article }: { article: Article }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (!article.imageUrl || imgFailed) {
    return (
      <div className="relative flex aspect-video w-full flex-col items-center justify-center rounded-t-lg bg-[#F0F7FF] px-4 text-center border-b border-[#E2E8F0]">
        <Newspaper className="h-8 w-8 text-[#0077B6]/50" aria-hidden="true" />
        <span className="mt-2 text-xs font-medium text-[#475569] line-clamp-1">
          {article.category}
        </span>
      </div>
    );
  }

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-t-lg bg-[#F0F7FF] border-b border-[#E2E8F0]">
      <img
        src={article.imageUrl}
        alt={article.title}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        loading="lazy"
      />
      <span className="absolute bottom-2.5 right-2.5 rounded border border-[#90E0EF] bg-[#FFFFFF]/95 px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.04em] text-[#0077B6] backdrop-blur-sm">
        {article.category}
      </span>
    </div>
  );
}

function getAuthorInitials(author: string): string {
  return author
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'AD';
}

export function BeritaSection({
  articles,
  categories = [],
  selectedCategory,
  searchQuery,
  onSelectCategory,
  onClearFilters,
}: BeritaSectionProps) {
  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredArticles = articles.filter((article) => {
    const matchCategory =
      selectedCategory === 'Semua' ||
      article.category.toLowerCase() === selectedCategory.toLowerCase();
    const matchSearch =
      normalizedSearch === '' ||
      article.title.toLowerCase().includes(normalizedSearch) ||
      article.excerpt.toLowerCase().includes(normalizedSearch) ||
      article.category.toLowerCase().includes(normalizedSearch);
    return matchCategory && matchSearch;
  });

  const headingLabel =
    selectedCategory === 'Semua' ? 'Berita Desa' : selectedCategory;
  const hasActiveFilter = selectedCategory !== 'Semua' || normalizedSearch !== '';

  return (
    <section className="space-y-5" aria-labelledby="berita-section-heading">
      {/* Horizontal Filter Chip Bar */}
      {onSelectCategory && categories.length > 0 && (
        <div
          className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          role="tablist"
          aria-label="Filter kategori berita"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'Semua'}
            onClick={() => onSelectCategory('Semua')}
            className={`min-h-[36px] rounded-full border px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF] ${
              selectedCategory === 'Semua'
                ? 'border-[#0077B6] bg-[#0077B6] text-[#FFFFFF]'
                : 'border-[#CBD5E1] bg-[#F0F7FF] text-[#475569] hover:bg-[#E0EFFF] hover:text-[#0077B6]'
            }`}
          >
            Semua
          </button>
          {categories.map((cat) => {
            const active = selectedCategory.toLowerCase() === cat.name.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => onSelectCategory(cat.name)}
                className={`min-h-[36px] rounded-full border px-3.5 py-1.5 text-[13px] font-semibold whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF] ${
                  active
                    ? 'border-[#0077B6] bg-[#0077B6] text-[#FFFFFF]'
                    : 'border-[#CBD5E1] bg-[#F0F7FF] text-[#475569] hover:bg-[#E0EFFF] hover:text-[#0077B6]'
                }`}
              >
                {cat.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Section Title */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-2.5">
        <h2
          id="berita-section-heading"
          className="font-display text-[20px] leading-7 font-bold text-[#0F172A]"
        >
          {headingLabel}
        </h2>

        {hasActiveFilter && (
          <button
            type="button"
            onClick={onClearFilters}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tampilkan Semua</span>
          </button>
        )}
      </div>

      {/* Empty State — calm clinical container without duplicate dummy button */}
      {filteredArticles.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-[#E2E8F0] bg-[#F0F7FF] px-6 py-16 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
          <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#90E0EF] bg-[#FFFFFF] text-[#0077B6]">
            <FileText className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-[20px] font-semibold text-[#0F172A]">
            Maaf, belum ada data
          </h3>
          <p className="mt-2 max-w-md text-sm leading-6 text-[#475569]">
            {hasActiveFilter
              ? `Tidak ditemukan artikel yang cocok dengan ${
                  normalizedSearch ? `kata kunci "${searchQuery}"` : ''
                }${
                  normalizedSearch && selectedCategory !== 'Semua' ? ' pada ' : ''
                }${
                  selectedCategory !== 'Semua' ? `kategori ${selectedCategory}` : ''
                }. Silakan coba kata kunci lain.`
              : `Belum ada artikel yang dituliskan dalam ${headingLabel}. Silakan kunjungi situs web kami dalam waktu dekat.`}
          </p>

          {hasActiveFilter && (
            <button
              type="button"
              onClick={onClearFilters}
              className="mt-5 inline-flex min-h-[40px] items-center gap-2 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-4 py-2 text-xs font-semibold text-[#0077B6] hover:bg-[#E0EFFF] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Pencarian</span>
            </button>
          )}
        </div>
      ) : (
        /* Bordered Card Grid */
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {filteredArticles.map((article) => (
            <article
              key={article.id}
              className="group flex flex-col overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:border-[#CBD5E1] hover:shadow-[0_6px_18px_rgba(15,23,42,0.06)]"
            >
              <Link to={`/artikel/${article.slug}`} className="block">
                <ArticleThumbnail article={article} />
              </Link>

              <div className="flex flex-1 items-start gap-3 p-4">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#90E0EF] bg-[#F0F7FF] text-xs font-bold text-[#0077B6]"
                  aria-hidden="true"
                >
                  {getAuthorInitials(article.author)}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="font-display text-[16px] leading-6 font-semibold text-[#0F172A] line-clamp-2 group-hover:text-[#0077B6] transition-colors">
                    <Link to={`/artikel/${article.slug}`}>{article.title}</Link>
                  </h3>

                  <p className="mt-1.5 text-xs font-medium leading-4 text-[#475569] truncate">
                    {article.author}
                  </p>
                  <p className="mt-1 text-xs leading-4 text-[#475569] tabular-nums">
                    <span className="font-mono font-medium text-[#0F172A]">
                      {formatNumberID(article.views)}
                    </span>{' '}
                    dibaca &middot; {formatArticleDate(article.date)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
