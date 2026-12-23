import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  initialEmptyState,
  sampleDummyData,
  type Article,
  type CommentItem,
  type LetterRequest,
  type PortalState,
  type PopulationStats,
  type SocialLinks,
  type VillageIdentity,
} from '../data/initialSeed';
import {
  WILAYAH_STORAGE_KEY,
  WILAYAH_UPDATED_EVENT,
  computeWilayahSummary,
  readWilayahList,
} from '../utils/wilayahRepository';
import { DATA_UPDATED_EVENT } from '../utils/livePopulationData';
import {
  buildDesaScopedKey,
  type DesaAktif,
  persistDesaAktif,
  toDesaAktif,
} from '../utils/desaAktif';
import { bindAdminToDesa, loadAdminProfile } from '../utils/adminProfile';
import { useAppSettings } from '../utils/appSettings';
import {
  APARAT_STORAGE_KEY,
  APARAT_UPDATED_EVENT,
  enrichAparatFromPenduduk,
  findActiveKepalaDesa,
  readAparatList,
  toPortalOfficials,
} from '../utils/pemerintahDesaRepository';
import { readPendudukRecords } from '../utils/populationRepository';

const STORAGE_KEY = 'opensid_portal_state_v1';
const ADMIN_AUTH_KEY = 'opensid_admin_logged_in';
const CITIZEN_AUTH_KEY = 'opensid_citizen_logged_in';

interface PortalContextValue {
  state: PortalState;
  /** Single Source of Truth untuk identitas desa aktif yang dipegang portal admin */
  desaAktif: DesaAktif;
  isAdminLoggedIn: boolean;
  isCitizenLoggedIn: boolean;
  loadDummyData: () => void;
  resetToFreshInstall: () => void;
  addArticle: (article: Omit<Article, 'id' | 'slug' | 'views'>) => Article;
  deleteArticle: (id: string) => void;
  incrementArticleViews: (slug: string) => void;
  addComment: (comment: Omit<CommentItem, 'id' | 'date'>) => void;
  submitLetterRequest: (
    request: Omit<LetterRequest, 'id' | 'nomorTiket' | 'tanggalAjuan' | 'status'>
  ) => LetterRequest;
  updateLetterStatus: (id: string, status: LetterRequest['status']) => void;
  updateIdentity: (partial: Partial<VillageIdentity>) => void;
  updatePopulation: (partial: Partial<PopulationStats>) => void;
  updateSocialLinks: (partial: Partial<SocialLinks>) => void;
  setAdminLoggedIn: (value: boolean) => void;
  setCitizenLoggedIn: (value: boolean) => void;
}

const PortalContext = createContext<PortalContextValue | null>(null);

function slugify(title: string): string {
  return (
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 80) || `artikel-${Date.now()}`
  );
}

function readInitialState(): PortalState {
  if (typeof window === 'undefined') {
    return initialEmptyState;
  }
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) {
      return initialEmptyState;
    }
    const parsed = JSON.parse(saved) as Partial<PortalState>;
    if (!parsed || typeof parsed !== 'object' || !parsed.identity) {
      return initialEmptyState;
    }
    return {
      ...initialEmptyState,
      ...parsed,
      identity: {
        ...initialEmptyState.identity,
        ...parsed.identity,
      },
      population: {
        ...initialEmptyState.population,
        ...(parsed.population ?? {}),
      },
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length > 0
          ? parsed.categories
          : initialEmptyState.categories,
      articles: Array.isArray(parsed.articles) ? parsed.articles : [],
      officials: Array.isArray(parsed.officials) ? parsed.officials : [],
      gallery: Array.isArray(parsed.gallery) ? parsed.gallery : [],
      synergies: Array.isArray(parsed.synergies) ? parsed.synergies : [],
      comments: Array.isArray(parsed.comments) ? parsed.comments : [],
      letterRequests: Array.isArray(parsed.letterRequests) ? parsed.letterRequests : [],
      socialLinks: {
        ...initialEmptyState.socialLinks,
        ...(parsed.socialLinks ?? {}),
      },
    };
  } catch {
    return initialEmptyState;
  }
}

export function PortalProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PortalState>(() => readInitialState());
  const [isAdminLoggedIn, setIsAdminLoggedInState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(ADMIN_AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [isCitizenLoggedIn, setIsCitizenLoggedInState] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(CITIZEN_AUTH_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [wilayahTick, setWilayahTick] = useState(0);
  const { app } = useAppSettings();

  useEffect(() => {
    const onWilayahUpdate = () => setWilayahTick((t) => t + 1);
    const onStorage = (e: StorageEvent) => {
      if (!e.key || e.key === WILAYAH_STORAGE_KEY || e.key === APARAT_STORAGE_KEY) {
        setWilayahTick((t) => t + 1);
      }
      if (e.key === STORAGE_KEY) {
        setState(readInitialState());
      }
    };
    window.addEventListener(WILAYAH_UPDATED_EVENT, onWilayahUpdate);
    window.addEventListener(APARAT_UPDATED_EVENT, onWilayahUpdate);
    window.addEventListener(DATA_UPDATED_EVENT, onWilayahUpdate);
    window.addEventListener('storage', onStorage);
    window.addEventListener('focus', onWilayahUpdate);
    return () => {
      window.removeEventListener(WILAYAH_UPDATED_EVENT, onWilayahUpdate);
      window.removeEventListener(APARAT_UPDATED_EVENT, onWilayahUpdate);
      window.removeEventListener(DATA_UPDATED_EVENT, onWilayahUpdate);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('focus', onWilayahUpdate);
    };
  }, []);

  const desaAktif = useMemo<DesaAktif>(
    () => toDesaAktif(state.identity, app.sebutanDesa),
    [state.identity, app.sebutanDesa]
  );

  const effectiveState = useMemo<PortalState>(() => {
    void wilayahTick;
    const wilayahSummary = computeWilayahSummary(readWilayahList());
    const pendudukList = readPendudukRecords();
    const enrichedAparat = enrichAparatFromPenduduk(
      readAparatList(desaAktif.kode_desa),
      pendudukList
    );
    const syncedOfficials = toPortalOfficials(enrichedAparat);
    const activeKades = findActiveKepalaDesa(enrichedAparat);

    return {
      ...state,
      identity: activeKades
        ? {
            ...state.identity,
            namaKepalaDesa: activeKades.nama,
            nipKepalaDesa: activeKades.nip || activeKades.nipd || state.identity.nipKepalaDesa,
          }
        : state.identity,
      officials: syncedOfficials,
      population: {
        ...state.population,
        total: wilayahSummary.totalPenduduk,
        lakiLaki: wilayahSummary.totalL,
        perempuan: wilayahSummary.totalP,
        kepalaKeluarga: wilayahSummary.totalKk,
        dusun: wilayahSummary.dusunBreakdown,
      },
    };
  }, [state, wilayahTick, desaAktif.kode_desa]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  // Sinkronkan snapshot `desaAktif` ke localStorage dan ikat akun admin ke satu `kode_desa`
  useEffect(() => {
    persistDesaAktif(desaAktif);
    bindAdminToDesa(desaAktif.kode_desa);
  }, [desaAktif]);

  const setAdminLoggedIn = (value: boolean) => {
    setIsAdminLoggedInState(value);
    try {
      window.localStorage.setItem(ADMIN_AUTH_KEY, value ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  };

  const setCitizenLoggedIn = (value: boolean) => {
    setIsCitizenLoggedInState(value);
    try {
      window.localStorage.setItem(CITIZEN_AUTH_KEY, value ? 'true' : 'false');
    } catch {
      // Ignore storage quota errors
    }
  };

  const loadDummyData = () => {
    setState((prev) => ({
      ...sampleDummyData,
      // Preserve citizen letter requests if tester already submitted one
      letterRequests:
        prev.letterRequests.length > 0
          ? prev.letterRequests
          : sampleDummyData.letterRequests,
    }));
  };

  const resetToFreshInstall = () => {
    setState(initialEmptyState);
  };

  const addArticle = (input: Omit<Article, 'id' | 'slug' | 'views'>): Article => {
    const now = Date.now();
    const baseSlug = slugify(input.title);
    let createdArticle: Article = {
      ...input,
      id: `art-${now}`,
      slug: baseSlug,
      views: 1,
    };

    setState((prev) => {
      const exists = prev.articles.some((a) => a.slug === baseSlug);
      const uniqueSlug = exists ? `${baseSlug}-${now.toString().slice(-4)}` : baseSlug;
      createdArticle = {
        ...input,
        id: `art-${now}`,
        slug: uniqueSlug,
        views: 1,
      };
      const hasCategory = prev.categories.some(
        (cat) => cat.name.toLowerCase() === input.category.toLowerCase()
      );
      const nextCategories = hasCategory
        ? prev.categories
        : [
            ...prev.categories,
            { id: `cat-${now}`, slug: slugify(input.category), name: input.category },
          ];
      return {
        ...prev,
        categories: nextCategories,
        articles: [createdArticle, ...prev.articles],
      };
    });

    return createdArticle;
  };

  const deleteArticle = (id: string) => {
    setState((prev) => {
      const target = prev.articles.find((a) => a.id === id);
      return {
        ...prev,
        articles: prev.articles.filter((art) => art.id !== id),
        comments: target
          ? prev.comments.filter((c) => c.articleSlug !== target.slug)
          : prev.comments,
      };
    });
  };

  const incrementArticleViews = (slug: string) => {
    setState((prev) => ({
      ...prev,
      articles: prev.articles.map((art) =>
        art.slug === slug ? { ...art, views: art.views + 1 } : art
      ),
    }));
  };

  const addComment = (input: Omit<CommentItem, 'id' | 'date'>) => {
    const today = new Date().toISOString().slice(0, 10);
    const newComment: CommentItem = {
      ...input,
      id: `com-${Date.now()}`,
      date: today,
    };
    setState((prev) => ({
      ...prev,
      comments: [newComment, ...prev.comments],
    }));
  };

  const submitLetterRequest = (
    input: Omit<LetterRequest, 'id' | 'nomorTiket' | 'tanggalAjuan' | 'status'>
  ): LetterRequest => {
    const now = new Date();
    const year = now.getFullYear();
    const today = now.toISOString().slice(0, 10);
    let createdRequest: LetterRequest = {
      ...input,
      id: `ltr-${now.getTime()}`,
      nomorTiket: `SRT-${year}-001`,
      tanggalAjuan: today,
      status: 'Menunggu Verifikasi',
    };
    setState((prev) => {
      const existingSeq = prev.letterRequests.reduce((max, req) => {
        const match = req.nomorTiket.match(/-(\d+)$/);
        const n = match ? Number(match[1]) : 0;
        return Number.isFinite(n) ? Math.max(max, n) : max;
      }, 0);
      const seq = String(existingSeq + 1).padStart(3, '0');
      createdRequest = {
        ...input,
        id: `ltr-${now.getTime()}`,
        nomorTiket: `SRT-${year}-${seq}`,
        tanggalAjuan: today,
        status: 'Menunggu Verifikasi',
      };
      return {
        ...prev,
        letterRequests: [createdRequest, ...prev.letterRequests],
      };
    });
    return createdRequest;
  };

  const updateLetterStatus = (id: string, status: LetterRequest['status']) => {
    setState((prev) => ({
      ...prev,
      letterRequests: prev.letterRequests.map((req) =>
        req.id === id ? { ...req, status } : req
      ),
    }));
  };

  const updateIdentity = (partial: Partial<VillageIdentity>) => {
    setState((prev) => ({
      ...prev,
      identity: { ...prev.identity, ...partial },
    }));
  };

  const updatePopulation = (partial: Partial<PopulationStats>) => {
    setState((prev) => ({
      ...prev,
      population: { ...prev.population, ...partial },
    }));
  };

  const updateSocialLinks = (partial: Partial<SocialLinks>) => {
    setState((prev) => ({
      ...prev,
      socialLinks: { ...prev.socialLinks, ...partial },
    }));
  };

  return (
    <PortalContext.Provider
      value={{
        state: effectiveState,
        desaAktif,
        isAdminLoggedIn,
        isCitizenLoggedIn,
        loadDummyData,
        resetToFreshInstall,
        addArticle,
        deleteArticle,
        incrementArticleViews,
        addComment,
        submitLetterRequest,
        updateLetterStatus,
        updateIdentity,
        updatePopulation,
        updateSocialLinks,
        setAdminLoggedIn,
        setCitizenLoggedIn,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) {
    throw new Error('usePortal must be used within PortalProvider');
  }
  return ctx;
}

/**
 * Hook kanonik untuk mengakses `desaAktif` (Single Source of Truth) dari
 * modul mana pun (Identitas Desa, AdminLayout, Profil Admin, Kependudukan,
 * Layanan Surat, Keuangan, dll.) agar seluruh modul terikat ke `kode_desa`
 * yang sama.
 */
export function useDesaAktif() {
  const { desaAktif, updateIdentity } = usePortal();
  const adminKodeDesa = loadAdminProfile().kode_desa;
  const isBoundToAdmin = Boolean(
    desaAktif.kode_desa && adminKodeDesa && desaAktif.kode_desa === adminKodeDesa
  );

  return {
    desaAktif,
    kodeDesa: desaAktif.kode_desa,
    namaDesa: desaAktif.nama_desa,
    displayTitle: desaAktif.displayTitle,
    wilayahLabel: desaAktif.wilayahLabel,
    adminKodeDesa,
    isBoundToAdmin,
    updateDesaAktif: updateIdentity,
    buildScopedKey: (baseKey: string) => buildDesaScopedKey(baseKey, desaAktif.kode_desa),
  };
}
