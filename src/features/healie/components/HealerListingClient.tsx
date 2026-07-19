'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Brain, Award, ChevronDown, Search, ChevronLeft, ChevronRight, LoaderCircle, SlidersHorizontal, X } from 'lucide-react';

import type { HealerRecord } from '@/src/shared/lib/healers';
import ProfilePhoto from '@/src/shared/components/ProfilePhoto';
import styles from './HealerListingPage.module.css';

type HealerListingClientProps = {
  healers: HealerListingRecord[];
  isPortal?: boolean;
};

type HealerListingRecord = Pick<
  HealerRecord,
  | 'id'
  | 'name'
  | 'photoUrl'
  | 'title'
  | 'specialization'
  | 'focusAreas'
  | 'experienceYears'
  | 'languages'
  | 'feeAmount'
  | 'feeCurrency'
>;

type FilterOverlay = 'expertise' | 'language' | 'specialization' | 'sort' | null;
type SortOption = 'default' | 'charges-asc' | 'charges-desc';

function extractFilterOptions(healers: HealerListingRecord[]) {
  const focusAreasSet = new Set<string>();
  const languagesSet = new Set<string>();
  const specializationsSet = new Set<string>();

  for (const healer of healers) {
    for (const area of healer.focusAreas) focusAreasSet.add(area);
    for (const lang of healer.languages) languagesSet.add(lang);
    if (healer.specialization) {
      specializationsSet.add(healer.specialization);
    }
  }

  return {
    focusAreas: [...focusAreasSet].sort(),
    languages: [...languagesSet].sort(),
    specializations: [...specializationsSet].sort(),
  };
}

function formatFee(healer: HealerListingRecord): string {
  if (healer.feeAmount === null || healer.feeAmount === 0) return 'Free';
  const symbol = healer.feeCurrency === 'INR' || !healer.feeCurrency ? '₹' : '$';
  return `${symbol}${healer.feeAmount}`;
}

export default function HealerListingClient({ healers, isPortal = false }: HealerListingClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [selectedFocusAreas, setSelectedFocusAreas] = useState<Set<string>>(new Set());
  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(new Set());
  const [selectedSpecializations, setSelectedSpecializations] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [currentPage, setCurrentPage] = useState(1);
  const [openOverlay, setOpenOverlay] = useState<FilterOverlay>(null);
  const [pendingHealerId, setPendingHealerId] = useState<string | null>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => extractFilterOptions(healers), [healers]);

  // Handle click outside to close dropdown overlays
  useEffect(() => {
    if (openOverlay === null) return;

    function handlePointerDown(event: PointerEvent) {
      if (!filterBarRef.current?.contains(event.target as Node)) {
        setOpenOverlay(null);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setOpenOverlay(null);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openOverlay]);

  // Reset page when filters, sorting, or search query change
  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFocusAreas, selectedLanguages, selectedSpecializations, sortBy, searchQuery]);

  const hasActiveFilters = selectedFocusAreas.size > 0 || selectedLanguages.size > 0 || selectedSpecializations.size > 0 || sortBy !== 'default';

  // Apply filters and search query
  const filteredHealers = useMemo(() => {
    return healers.filter((healer) => {
      // Search match
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = healer.name.toLowerCase().includes(query);
        const matchesTitle = healer.title.toLowerCase().includes(query);
        const matchesFocus = healer.focusAreas.some((area) => area.toLowerCase().includes(query));
        const matchesLang = healer.languages.some((lang) => lang.toLowerCase().includes(query));
        const matchesSpecialization = healer.specialization?.toLowerCase().includes(query) ?? false;

        if (!matchesName && !matchesTitle && !matchesFocus && !matchesLang && !matchesSpecialization) {
          return false;
        }
      }

      // Specialization filter
      if (
        selectedSpecializations.size > 0 &&
        (!healer.specialization || !selectedSpecializations.has(healer.specialization))
      ) {
        return false;
      }

      // Expertise filter
      if (
        selectedFocusAreas.size > 0 &&
        !healer.focusAreas.some((area) => selectedFocusAreas.has(area))
      ) {
        return false;
      }

      // Language filter
      if (
        selectedLanguages.size > 0 &&
        !healer.languages.some((lang) => selectedLanguages.has(lang))
      ) {
        return false;
      }

      return true;
    });
  }, [healers, searchQuery, selectedFocusAreas, selectedLanguages, selectedSpecializations]);

  // Apply sorting
  const sortedHealers = useMemo(() => {
    const list = [...filteredHealers];
    if (sortBy === 'charges-asc') {
      return list.sort((a, b) => {
        const feeA = a.feeAmount ?? 0;
        const feeB = b.feeAmount ?? 0;
        return feeA - feeB;
      });
    } else if (sortBy === 'charges-desc') {
      return list.sort((a, b) => {
        const feeA = a.feeAmount ?? 0;
        const feeB = b.feeAmount ?? 0;
        return feeB - feeA;
      });
    }
    return list;
  }, [filteredHealers, sortBy]);

  // Pagination logic: 12 healers per page
  const itemsPerPage = 12;
  const totalItems = sortedHealers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  
  const currentItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return sortedHealers.slice(startIndex, startIndex + itemsPerPage);
  }, [sortedHealers, currentPage]);

  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min(currentPage * itemsPerPage, totalItems);

  function toggleFilter(set: Set<string>, setter: (s: Set<string>) => void, value: string) {
    const next = new Set(set);
    if (next.has(value)) {
      next.delete(value);
    } else {
      next.add(value);
    }
    setter(next);
  }

  function clearAll() {
    setSelectedFocusAreas(new Set());
    setSelectedLanguages(new Set());
    setSelectedSpecializations(new Set());
    setSortBy('default');
    setOpenOverlay(null);
    setCurrentPage(1);
  }

  function toggleOverlay(overlay: Exclude<FilterOverlay, null>) {
    setOpenOverlay((current) => (current === overlay ? null : overlay));
  }

  function getCountLabel(count: number) {
    return count > 0 ? `${count} selected` : 'Any';
  }

  function getSortLabel(value: SortOption) {
    if (value === 'charges-asc') return 'Charges: Low to High';
    if (value === 'charges-desc') return 'Charges: High to Low';
    return 'Default';
  }

  if (healers.length === 0) {
    return (
      <section className={styles.emptyState}>
        <h2>No healers have open slots right now</h2>
        <p>
          Please check back later. Healers with recurring availability will
          appear here as soon as their next bookable slots are generated.
        </p>
      </section>
    );
  }

  return (
    <div className={styles.interactiveListing}>
      {/* Toolbar with Search and Filters Button */}
      <div className={styles.toolbar}>
        <div className={styles.searchBar}>
          <Search className={styles.searchIcon} size={18} />
          <input
            type="text"
            placeholder="Search healers by name, role, expertise..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={styles.searchInput}
          />
          {searchQuery && (
            <button
              type="button"
              className={styles.searchClearBtn}
              onClick={() => setSearchQuery('')}
              aria-label="Clear search query"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={showFilters ? styles.filterToggleActive : styles.filterToggle}
          onClick={() => setShowFilters((prev) => !prev)}
          aria-expanded={showFilters}
          aria-label="Toggle filters"
        >
          <SlidersHorizontal size={15} />
          <span>Filters</span>
          {hasActiveFilters && (
            <span className={styles.filterBadge}>
              {(selectedFocusAreas.size > 0 ? 1 : 0) +
                (selectedLanguages.size > 0 ? 1 : 0) +
                (selectedSpecializations.size > 0 ? 1 : 0) +
                (sortBy !== 'default' ? 1 : 0)}
            </span>
          )}
        </button>
      </div>

      {/* Filter Bar (Hidden behind icon, toggles slide-in view) */}
      {showFilters && (
        <div ref={filterBarRef} className={styles.filterBar}>
          {options.specializations.length > 0 && (
            <div className={styles.filterMenu}>
              <button
                type="button"
                className={selectedSpecializations.size > 0 ? styles.filterTriggerActive : styles.filterTrigger}
                aria-expanded={openOverlay === 'specialization'}
                aria-controls="healer-specialization-filter"
                onClick={() => toggleOverlay('specialization')}
              >
                <span>Specialization</span>
                <span className={styles.filterTriggerMeta}>
                  {getCountLabel(selectedSpecializations.size)}
                </span>
                <ChevronDown className={styles.filterTriggerIcon} size={14} aria-hidden="true" />
              </button>

              {openOverlay === 'specialization' && (
                <div
                  id="healer-specialization-filter"
                  className={styles.filterOverlay}
                  role="group"
                  aria-label="Specialization filters"
                >
                  <div className={styles.overlayHeader}>
                    <span>Choose specialization</span>
                    {selectedSpecializations.size > 0 && (
                      <button
                        type="button"
                        className={styles.overlayClearBtn}
                        onClick={() => setSelectedSpecializations(new Set())}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className={styles.overlayChipGroup}>
                    {options.specializations.map((spec) => (
                      <button
                        key={spec}
                        type="button"
                        className={selectedSpecializations.has(spec) ? styles.chipActive : styles.chip}
                        onClick={() => toggleFilter(selectedSpecializations, setSelectedSpecializations, spec)}
                      >
                        {spec}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={styles.overlayDoneBtn}
                    onClick={() => setOpenOverlay(null)}
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          )}

          <div className={styles.filterMenu}>
            <button
              type="button"
              className={selectedFocusAreas.size > 0 ? styles.filterTriggerActive : styles.filterTrigger}
              aria-expanded={openOverlay === 'expertise'}
              aria-controls="healer-expertise-filter"
              onClick={() => toggleOverlay('expertise')}
            >
              <span>Expertise</span>
              <span className={styles.filterTriggerMeta}>
                {getCountLabel(selectedFocusAreas.size)}
              </span>
              <ChevronDown className={styles.filterTriggerIcon} size={14} aria-hidden="true" />
            </button>

            {openOverlay === 'expertise' && (
              <div
                id="healer-expertise-filter"
                className={`${styles.filterOverlay} ${styles.expertiseOverlay}`}
                role="group"
                aria-label="Expertise filters"
              >
                <div className={styles.overlayHeader}>
                  <span>Choose expertise</span>
                  {selectedFocusAreas.size > 0 && (
                    <button
                      type="button"
                      className={styles.overlayClearBtn}
                      onClick={() => setSelectedFocusAreas(new Set())}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <div className={styles.overlayChipGroup}>
                  {options.focusAreas.map((area) => (
                    <button
                      key={area}
                      type="button"
                      className={selectedFocusAreas.has(area) ? styles.chipActive : styles.chip}
                      onClick={() => toggleFilter(selectedFocusAreas, setSelectedFocusAreas, area)}
                    >
                      {area}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className={styles.overlayDoneBtn}
                  onClick={() => setOpenOverlay(null)}
                >
                  Done
                </button>
              </div>
            )}
          </div>

          {options.languages.length > 0 && (
            <div className={styles.filterMenu}>
              <button
                type="button"
                className={selectedLanguages.size > 0 ? styles.filterTriggerActive : styles.filterTrigger}
                aria-expanded={openOverlay === 'language'}
                aria-controls="healer-language-filter"
                onClick={() => toggleOverlay('language')}
              >
                <span>Language</span>
                <span className={styles.filterTriggerMeta}>
                  {getCountLabel(selectedLanguages.size)}
                </span>
                <ChevronDown className={styles.filterTriggerIcon} size={14} aria-hidden="true" />
              </button>

              {openOverlay === 'language' && (
                <div
                  id="healer-language-filter"
                  className={styles.filterOverlay}
                  role="group"
                  aria-label="Language filters"
                >
                  <div className={styles.overlayHeader}>
                    <span>Choose language</span>
                    {selectedLanguages.size > 0 && (
                      <button
                        type="button"
                        className={styles.overlayClearBtn}
                        onClick={() => setSelectedLanguages(new Set())}
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className={styles.overlayChipGroup}>
                    {options.languages.map((lang) => (
                      <button
                        key={lang}
                        type="button"
                        className={selectedLanguages.has(lang) ? styles.chipActive : styles.chip}
                        onClick={() => toggleFilter(selectedLanguages, setSelectedLanguages, lang)}
                      >
                        {lang}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className={styles.overlayDoneBtn}
                    onClick={() => setOpenOverlay(null)}
                  >
                    Done
                  </button>
                </div>
              )}
            </div>
          )}

          <div className={styles.filterDivider} />

          <div className={styles.filterMenu}>
            <button
              type="button"
              className={sortBy !== 'default' ? styles.filterTriggerActive : styles.filterTrigger}
              aria-expanded={openOverlay === 'sort'}
              aria-controls="healer-sort-filter"
              onClick={() => toggleOverlay('sort')}
            >
              <span>Sort by</span>
              <span className={styles.filterTriggerMeta}>{getSortLabel(sortBy)}</span>
              <ChevronDown className={styles.filterTriggerIcon} size={14} aria-hidden="true" />
            </button>

            {openOverlay === 'sort' && (
              <div
                id="healer-sort-filter"
                className={styles.filterOverlay}
                role="group"
                aria-label="Sorting options"
              >
                <div className={styles.overlayHeader}>
                  <span>Select sort order</span>
                </div>
                <div className={styles.overlayChipGroup}>
                  <button
                    type="button"
                    className={sortBy === 'default' ? styles.chipActive : styles.chip}
                    onClick={() => {
                      setSortBy('default');
                      setOpenOverlay(null);
                    }}
                  >
                    Default
                  </button>
                  <button
                    type="button"
                    className={sortBy === 'charges-asc' ? styles.chipActive : styles.chip}
                    onClick={() => {
                      setSortBy('charges-asc');
                      setOpenOverlay(null);
                    }}
                  >
                    Charges: Low to High
                  </button>
                  <button
                    type="button"
                    className={sortBy === 'charges-desc' ? styles.chipActive : styles.chip}
                    onClick={() => {
                      setSortBy('charges-desc');
                      setOpenOverlay(null);
                    }}
                  >
                    Charges: High to Low
                  </button>
                </div>
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <>
              <div className={styles.filterDivider} />
              <button type="button" className={styles.clearBtn} onClick={clearAll}>
                Clear all
              </button>
            </>
          )}
        </div>
      )}

      {/* Grid Results */}
      {currentItems.length > 0 ? (
        <>
          <section className={styles.grid}>
            {currentItems.map((healer) => (
              <article key={healer.id} className={styles.card}>
                <Link
                  className={styles.cardOverlayLink}
                  href={isPortal ? `/healie/healers/${healer.id}` : `/healers/${healer.id}`}
                  aria-label={`View profile of ${healer.name}`}
                  prefetch
                  onNavigate={() => setPendingHealerId(healer.id)}
                />

                <div className={styles.feeBadge}>
                  <span className={styles.feeBadgeAmount}>{formatFee(healer)}</span>
                  {healer.feeAmount !== null && healer.feeAmount !== 0 && (
                    <span className={styles.feeBadgeLabel}> / session</span>
                  )}
                </div>

                <div className={styles.cardTop}>
                  <div className={styles.identity}>
                    <ProfilePhoto
                      src={healer.photoUrl}
                      alt={`${healer.name} profile photo`}
                      size="lg"
                      className={styles.profileImg}
                    />
                    <div className={styles.infoCol}>
                      <h2 className={styles.name}>{healer.name}</h2>
                      {healer.specialization ? (
                        <p className={styles.specializationText}>
                          {healer.specialization}
                        </p>
                      ) : null}

                      <div className={styles.roleRow}>
                        <Brain className={styles.roleIcon} size={15} />
                        <span className={styles.roleText}>{healer.title}</span>
                      </div>

                      <div className={styles.experienceRow}>
                        <Award className={styles.expIcon} size={15} />
                        <span className={styles.expText}>
                          {healer.experienceYears < 1 ? 'Fresher' : `${healer.experienceYears} Years of Experience`}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className={styles.cardBottom}>
                  <div className={styles.languagesBlock}>
                    <span className={styles.metaLabel}>LANGUAGES:</span>
                    <span className={styles.languagesText}>
                      {healer.languages.join(', ')}
                    </span>
                  </div>

                  <div className={styles.expertiseBlock}>
                    <span className={styles.metaLabel}>EXPERTISE:</span>
                    <span className={styles.expertiseText}>
                      {healer.focusAreas.join(', ')}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </section>

          {pendingHealerId ? (
            <div
              className={styles.navigationLoadingOverlay}
              role="status"
              aria-live="polite"
              aria-label="Loading healer profile"
            >
              <LoaderCircle
                className={styles.navigationSpinner}
                size={52}
                strokeWidth={2}
                aria-hidden="true"
              />
            </div>
          ) : null}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className={styles.paginationBar}>
              <div className={styles.paginationInfo}>
                Showing {rangeStart} to {rangeEnd} of {totalItems} healers
              </div>
              <div className={styles.paginationControls}>
                <button
                  type="button"
                  className={styles.paginationBtn}
                  disabled={currentPage === 1}
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    className={
                      page === currentPage
                        ? styles.paginationBtnActive
                        : styles.paginationPageBtn
                    }
                    onClick={() => setCurrentPage(page)}
                    aria-label={`Page ${page}`}
                    aria-current={page === currentPage ? 'page' : undefined}
                  >
                    {page}
                  </button>
                ))}

                <button
                  type="button"
                  className={styles.paginationBtn}
                  disabled={currentPage === totalPages}
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  aria-label="Next page"
                >
                  <span>Next</span>
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <section className={styles.emptyState}>
          <Search className={styles.emptyIcon} size={40} strokeWidth={1.5} />
          <h2>No healers match your filters</h2>
          <p>
            Try removing a filter to see more therapists, or check back later
            for new availability.
          </p>
          {hasActiveFilters && (
            <button type="button" className={styles.clearBtn} onClick={clearAll}>
              Clear all filters
            </button>
          )}
        </section>
      )}
    </div>
  );
}
