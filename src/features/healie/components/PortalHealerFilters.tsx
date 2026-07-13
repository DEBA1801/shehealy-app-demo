'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';

import type { HealerRecord } from '@/src/shared/lib/healers';
import PortalHealerCard from './PortalHealerCard';
import styles from './PortalHealerListingPage.module.css';

type PortalHealerFiltersProps = {
  healers: HealerRecord[];
};

type FilterOverlay = 'expertise' | 'language' | 'specialization' | null;

function extractFilterOptions(healers: HealerRecord[]) {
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

export default function PortalHealerFilters({ healers }: PortalHealerFiltersProps) {
  const [selectedFocusAreas, setSelectedFocusAreas] = useState<Set<string>>(new Set());
  const [selectedLanguages, setSelectedLanguages] = useState<Set<string>>(new Set());
  const [selectedSpecializations, setSelectedSpecializations] = useState<Set<string>>(new Set());
  const [currentPage, setCurrentPage] = useState(1);
  const [openOverlay, setOpenOverlay] = useState<FilterOverlay>(null);
  const filterBarRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => extractFilterOptions(healers), [healers]);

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

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedFocusAreas, selectedLanguages, selectedSpecializations]);

  const hasActiveFilters =
    selectedFocusAreas.size > 0 ||
    selectedLanguages.size > 0 ||
    selectedSpecializations.size > 0;

  const filteredHealers = useMemo(() => {
    return healers.filter((healer) => {
      if (
        selectedFocusAreas.size > 0 &&
        !healer.focusAreas.some((area) => selectedFocusAreas.has(area))
      ) {
        return false;
      }

      if (
        selectedLanguages.size > 0 &&
        !healer.languages.some((lang) => selectedLanguages.has(lang))
      ) {
        return false;
      }

      if (
        selectedSpecializations.size > 0 &&
        (!healer.specialization || !selectedSpecializations.has(healer.specialization))
      ) {
        return false;
      }

      return true;
    });
  }, [healers, selectedFocusAreas, selectedLanguages, selectedSpecializations]);

  const itemsPerPage = 12;
  const totalItems = filteredHealers.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / itemsPerPage));
  const currentItems = useMemo(() => {
    const startIndex = (currentPage - 1) * itemsPerPage;
    return filteredHealers.slice(startIndex, startIndex + itemsPerPage);
  }, [filteredHealers, currentPage]);
  const rangeStart = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
  const rangeEnd = Math.min(currentPage * itemsPerPage, totalItems);

  function toggleFilter(
    set: Set<string>,
    setter: (s: Set<string>) => void,
    value: string,
  ) {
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
    setOpenOverlay(null);
    setCurrentPage(1);
  }

  function toggleOverlay(overlay: Exclude<FilterOverlay, null>) {
    setOpenOverlay((current) => (current === overlay ? null : overlay));
  }

  function getCountLabel(count: number) {
    return count > 0 ? `${count} selected` : 'Any';
  }

  return (
    <>
      {/* Filter Bar */}
      <div ref={filterBarRef} className={styles.filterBar}>
        {options.specializations.length > 0 && (
          <div className={styles.filterMenu}>
            <button
              type="button"
              className={
                selectedSpecializations.size > 0
                  ? styles.filterTriggerActive
                  : styles.filterTrigger
              }
              aria-expanded={openOverlay === 'specialization'}
              aria-controls="healer-specialization-filter"
              onClick={() => toggleOverlay('specialization')}
            >
              <span>Specialization</span>
              <span className={styles.filterTriggerMeta}>
                {getCountLabel(selectedSpecializations.size)}
              </span>
              <ChevronDown
                className={styles.filterTriggerIcon}
                size={14}
                aria-hidden="true"
              />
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
                      className={
                        selectedSpecializations.has(spec) ? styles.chipActive : styles.chip
                      }
                      onClick={() =>
                        toggleFilter(selectedSpecializations, setSelectedSpecializations, spec)
                      }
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
            className={
              selectedFocusAreas.size > 0
                ? styles.filterTriggerActive
                : styles.filterTrigger
            }
            aria-expanded={openOverlay === 'expertise'}
            aria-controls="healer-expertise-filter"
            onClick={() => toggleOverlay('expertise')}
          >
            <span>Expertise</span>
            <span className={styles.filterTriggerMeta}>
              {getCountLabel(selectedFocusAreas.size)}
            </span>
            <ChevronDown
              className={styles.filterTriggerIcon}
              size={14}
              aria-hidden="true"
            />
          </button>

          {openOverlay === 'expertise' && (
            <div
              id="healer-expertise-filter"
              className={styles.filterOverlay}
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
                    className={
                      selectedFocusAreas.has(area) ? styles.chipActive : styles.chip
                    }
                    onClick={() =>
                      toggleFilter(selectedFocusAreas, setSelectedFocusAreas, area)
                    }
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

        {options.languages.length > 1 && (
          <>
            <div className={styles.filterMenu}>
              <button
                type="button"
                className={
                  selectedLanguages.size > 0
                    ? styles.filterTriggerActive
                    : styles.filterTrigger
                }
                aria-expanded={openOverlay === 'language'}
                aria-controls="healer-language-filter"
                onClick={() => toggleOverlay('language')}
              >
                <span>Language</span>
                <span className={styles.filterTriggerMeta}>
                  {getCountLabel(selectedLanguages.size)}
                </span>
                <ChevronDown
                  className={styles.filterTriggerIcon}
                  size={14}
                  aria-hidden="true"
                />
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
                        className={
                          selectedLanguages.has(lang) ? styles.chipActive : styles.chip
                        }
                        onClick={() =>
                          toggleFilter(selectedLanguages, setSelectedLanguages, lang)
                        }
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
          </>
        )}

        {hasActiveFilters && (
          <>
            <div className={styles.filterDivider} />
            <button type="button" className={styles.clearBtn} onClick={clearAll}>
              Clear all
            </button>
          </>
        )}
      </div>

      {/* Results */}
      {currentItems.length > 0 ? (
        <>
          <section className={styles.grid}>
            {currentItems.map((healer) => (
              <PortalHealerCard key={healer.id} healer={healer} />
            ))}
          </section>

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
                  onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    className={page === currentPage ? styles.paginationBtnActive : styles.paginationBtn}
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
                  onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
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
    </>
  );
}
