import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Eye, MessageSquare, Newspaper, Send } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { Header } from '../components/Header';
import { Navbar } from '../components/Navbar';
import { SidebarWidgets } from '../components/SidebarWidgets';
import { Footer } from '../components/Footer';
import { PublicTickerBar } from '../components/PublicTickerBar';
import { formatArticleDate, formatNumberID } from '../utils/formatters';
import { getThemeCssVars, useWebAppearance } from '../utils/webAppearance';

export function ArticleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { state, incrementArticleViews, addComment } = usePortal();
  const appearance = useWebAppearance();

  const [author, setAuthor] = useState('');
  const [commentText, setCommentText] = useState('');
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const viewedSlugRef = useRef<string | null>(null);

  const article = state.articles.find((a) => a.slug === slug);

  useEffect(() => {
    window.scrollTo(0, 0);
    setImgFailed(false);
  }, [slug]);

  useEffect(() => {
    if (slug && article && viewedSlugRef.current !== slug) {
      viewedSlugRef.current = slug;
      incrementArticleViews(slug);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const articleComments = state.comments.filter(
    (c) => c.articleSlug === slug
  );

  const handleSubmitComment = (e: FormEvent) => {
    e.preventDefault();
    if (!article || !author.trim() || !commentText.trim()) return;
    addComment({
      articleSlug: article.slug,
      articleTitle: article.title,
      author: author.trim(),
      text: commentText.trim(),
    });
    setAuthor('');
    setCommentText('');
    setSubmittedNotice(true);
    window.setTimeout(() => setSubmittedNotice(false), 3500);
  };

  return (
    <div
      className="public-themed min-h-screen flex flex-col bg-[#FAFCFF]"
      style={getThemeCssVars(appearance.theme)}
    >
      <Header />
      <Navbar />
      <PublicTickerBar ticker={appearance.ticker} primaryColor={appearance.theme.primaryColor} />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 sm:px-6 pt-5 pb-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
          {/* Article Column */}
          <div className="min-w-0">
            {!article ? (
              <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-8 text-center shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
                <h1 className="font-display text-[22px] font-bold text-[#0F172A]">
                  Artikel tidak ditemukan
                </h1>
                <p className="mt-2 text-sm text-[#475569]">
                  Artikel yang Anda cari belum tersedia atau telah dihapus dari portal.
                </p>
                <Link
                  to="/"
                  className="mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0077B6] px-5 text-sm font-semibold text-white hover:bg-[#006399] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Kembali ke Beranda</span>
                </Link>
              </section>
            ) : (
              <div className="space-y-6">
                <article className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
                  {/* Breadcrumb */}
                  <nav
                    aria-label="Breadcrumb"
                    className="mb-3 flex flex-wrap items-center gap-1.5 text-xs text-[#475569]"
                  >
                    <Link to="/" className="hover:text-[#0077B6] transition-colors">
                      Beranda
                    </Link>
                    <span aria-hidden="true">/</span>
                    <button
                      type="button"
                      onClick={() => navigate('/', { state: { selectedCategory: article.category } })}
                      className="font-semibold text-[#0077B6] hover:underline"
                    >
                      {article.category}
                    </button>
                  </nav>

                  {/* Hero Image */}
                  {article.imageUrl && (
                    <figure className="mb-5 overflow-hidden rounded-lg border border-[#E2E8F0] bg-[#F0F7FF]">
                      {imgFailed ? (
                        <div className="flex aspect-video flex-col items-center justify-center bg-[#F0F7FF] text-[#475569]">
                          <Newspaper className="h-8 w-8 text-[#0077B6]/50" aria-hidden="true" />
                          <span className="mt-2 text-xs font-medium">
                            Gambar tidak dapat dimuat
                          </span>
                        </div>
                      ) : (
                        <img
                          src={article.imageUrl}
                          alt={article.title}
                          referrerPolicy="no-referrer"
                          onError={() => setImgFailed(true)}
                          className="aspect-video w-full max-h-[480px] object-cover"
                        />
                      )}
                    </figure>
                  )}

                  {/* Title & metadata */}
                  <h1 className="font-display text-[22px] sm:text-[26px] font-bold tracking-[0.01em] text-[#0F172A] leading-[1.3] [text-wrap:balance]">
                    {article.title}
                  </h1>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0077B6] text-xs font-bold text-white"
                      >
                        {(article.author || 'AD').slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] leading-tight">
                          {article.author}
                        </p>
                        <p className="text-xs text-[#475569] tabular-nums mt-0.5">
                          {formatArticleDate(article.date)} ·{' '}
                          <span className="font-mono font-medium text-[#0F172A]">
                            {formatNumberID(article.views)}x
                          </span>{' '}
                          dibaca
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded border border-[#90E0EF] bg-[#F0F7FF] px-3 py-1.5 text-xs font-semibold text-[#0077B6]">
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        <span className="font-mono tabular-nums">{formatNumberID(article.views)}</span>
                      </span>
                      <Link
                        to="/"
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border-[1.5px] border-[#0077B6] bg-[#FFFFFF] px-3.5 text-xs font-semibold text-[#0077B6] hover:bg-[#F0F7FF] transition-colors"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Kembali</span>
                      </Link>
                    </div>
                  </div>

                  {/* Body text */}
                  <div className="mt-5 rounded-lg border border-[#E2E8F0] bg-[#FAFCFF] p-4 sm:p-5">
                    <div className="max-w-prose space-y-4 text-[15px] leading-[1.65] text-[#0F172A]">
                      {article.content.map((para, idx) => (
                        <p key={idx}>{para}</p>
                      ))}
                    </div>
                  </div>
                </article>

                {/* Comment Section — MediCare+ accessible form */}
                <section className="rounded-lg border border-[#E2E8F0] bg-[#FFFFFF] p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.06),0_1px_2px_rgba(0,0,0,0.04)]">
                  <div className="mb-4 border-b border-[#E2E8F0] pb-3">
                    <h2 className="font-display text-[20px] font-semibold text-[#0F172A]">
                      <span className="font-mono text-[#0077B6]">{articleComments.length}</span> Komentar
                    </h2>
                  </div>

                  <form onSubmit={handleSubmitComment} className="space-y-4 mb-6">
                    <div>
                      <label
                        htmlFor="comment-author"
                        className="block text-[14px] font-semibold text-[#0F172A] mb-1.5"
                      >
                        Nama Anda <span className="text-[#DC2626]" aria-hidden="true">*</span>
                      </label>
                      <input
                        id="comment-author"
                        type="text"
                        required
                        value={author}
                        onChange={(e) => setAuthor(e.target.value)}
                        placeholder="Contoh: Ahmad Hidayat"
                        className="min-h-[44px] w-full rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF] transition-colors"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="comment-body"
                        className="block text-[14px] font-semibold text-[#0F172A] mb-1.5"
                      >
                        Isi Komentar <span className="text-[#DC2626]" aria-hidden="true">*</span>
                      </label>
                      <textarea
                        id="comment-body"
                        required
                        rows={3}
                        value={commentText}
                        onChange={(e) => setCommentText(e.target.value)}
                        placeholder="Sampaikan tanggapan atau masukan yang santun terkait artikel ini..."
                        className="w-full resize-none rounded-lg border-[1.5px] border-[#CBD5E1] bg-[#FFFFFF] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:border-[#0077B6] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF] transition-colors"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {submittedNotice ? (
                        <span className="inline-flex items-center gap-1.5 rounded border border-[#A7F3D0] bg-[#ECFDF5] px-2.5 py-1 text-xs font-semibold text-[#059669]">
                          Komentar tersimpan dan tampil pada sidebar.
                        </span>
                      ) : (
                        <span className="text-xs text-[#475569]">
                          Tanda <span className="text-[#DC2626] font-semibold">*</span> wajib diisi.
                        </span>
                      )}
                      <button
                        type="submit"
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0077B6] px-6 text-sm font-semibold text-white hover:bg-[#006399] active:bg-[#005280] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0077B6] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAFCFF]"
                      >
                        <Send className="h-4 w-4" aria-hidden="true" />
                        <span>Kirim Komentar</span>
                      </button>
                    </div>
                  </form>

                  {articleComments.length === 0 ? (
                    <div className="flex items-center gap-2 rounded-lg border border-[#E2E8F0] bg-[#F0F7FF] px-4 py-4 text-xs text-[#475569]">
                      <MessageSquare className="h-4 w-4 text-[#0077B6]" aria-hidden="true" />
                      <span>Belum ada komentar pada artikel ini. Jadilah yang pertama berkomentar.</span>
                    </div>
                  ) : (
                    <ul className="divide-y divide-[#E2E8F0]">
                      {articleComments.map((c) => (
                        <li key={c.id} className="flex gap-3 py-4 first:pt-0 last:pb-0">
                          <span
                            aria-hidden="true"
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#90E0EF] bg-[#F0F7FF] text-xs font-bold text-[#0077B6]"
                          >
                            {c.author.slice(0, 2).toUpperCase()}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-semibold text-[#0F172A]">
                                {c.author}
                              </span>
                              <span className="font-mono text-[#475569]">
                                {formatArticleDate(c.date)}
                              </span>
                            </div>
                            <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                              {c.text}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </div>

          <div className="min-w-0">
            <SidebarWidgets
              selectedCategory={article?.category ?? 'Semua'}
              onSelectCategory={(cat) => {
                navigate('/', { state: { selectedCategory: cat } });
              }}
            />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
