import { useEffect, useMemo, useRef, useState } from 'react';
import { getMessages, type Locale } from '../lib/i18n';
import type { TailoredCvRecord } from '../types/cv';

interface Props {
  initialItems: TailoredCvRecord[];
  sourceCvsCount: number;
  isComplete: boolean;
  locale: Locale;
}

type LangFilter = 'all' | 'es' | 'en';
type SortMode = 'newest' | 'score' | 'title';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

function formatShortDate(iso: string, locale: Locale): string {
  try {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) return '—';
    return new Intl.DateTimeFormat(locale === 'es' ? 'es-CL' : 'en-US', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(dt);
  } catch {
    return '—';
  }
}

export default function DashboardManager({
  initialItems,
  sourceCvsCount,
  isComplete,
  locale,
}: Props) {
  const t = getMessages(locale).dashboard;

  const [items, setItems] = useState<TailoredCvRecord[]>(initialItems);
  const [query, setQuery] = useState('');
  const [langFilter, setLangFilter] = useState<LangFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');

  // Edit metadata modal state
  const [editingItem, setEditingItem] = useState<TailoredCvRecord | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deletingItem, setDeletingItem] = useState<TailoredCvRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Toast feedback state
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const editDialogRef = useRef<HTMLDialogElement | null>(null);
  const deleteDialogRef = useRef<HTMLDialogElement | null>(null);

  const showToast = (next: ToastState) => {
    setToast(next);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      toastTimerRef.current = null;
      setToast(null);
    }, 4500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const dialog = editDialogRef.current;
    if (!dialog) return;
    if (editingItem && !dialog.open) {
      dialog.showModal();
    } else if (!editingItem && dialog.open) {
      dialog.close();
    }
  }, [editingItem]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!dialog) return;
    if (deletingItem && !dialog.open) {
      dialog.showModal();
    } else if (!deletingItem && dialog.open) {
      dialog.close();
    }
  }, [deletingItem]);

  const openEditModal = (item: TailoredCvRecord) => {
    setEditingItem(item);
    setEditTitle(item.job_title || '');
    setEditCompany(item.company_name || '');
    setEditUrl(item.job_url || '');
    setEditError('');
  };

  const handleSaveEdit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingItem) return;

    const cleanTitle = editTitle.trim();
    if (cleanTitle.length < 2) {
      setEditError(getMessages(locale).api.missingJobTitle);
      return;
    }

    setSavingEdit(true);
    setEditError('');
    try {
      const res = await fetch(`/api/tailor/${editingItem.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobTitle: cleanTitle,
          companyName: editCompany.trim(),
          jobUrl: editUrl.trim(),
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        record?: TailoredCvRecord;
        error?: string;
      } | null;

      if (!res.ok || !data?.record) {
        setEditError(data?.error || t.toastErrorGeneric);
        return;
      }

      const updatedRecord = data.record;
      setItems((prev) =>
        prev.map((row) => (row.id === updatedRecord.id ? updatedRecord : row))
      );
      setEditingItem(null);
      showToast({ type: 'success', message: t.toastUpdated });
    } catch {
      setEditError(t.toastErrorGeneric);
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/tailor/${deletingItem.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        error?: string;
      } | null;

      if (!res.ok) {
        setDeletingItem(null);
        showToast({ type: 'error', message: data?.error || t.toastErrorGeneric });
        return;
      }

      const removedId = deletingItem.id;
      setItems((prev) => prev.filter((row) => row.id !== removedId));
      setDeletingItem(null);
      showToast({ type: 'success', message: t.toastDeleted });
    } catch {
      setDeletingItem(null);
      showToast({ type: 'error', message: t.toastErrorGeneric });
    } finally {
      setDeleting(false);
    }
  };

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (langFilter !== 'all' && item.language.toLowerCase() !== langFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = `${item.job_title} ${item.company_name || ''}`.toLowerCase();
      return haystack.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'score') {
        return (b.ats_match_score || 0) - (a.ats_match_score || 0);
      }
      if (sortMode === 'title') {
        return a.job_title.localeCompare(b.job_title, locale);
      }
      return Date.parse(b.created_at || '') - Date.parse(a.created_at || '');
    });
  }, [items, query, langFilter, sortMode, locale]);

  const hasActiveFilters = Boolean(query.trim() || langFilter !== 'all');

  return (
    <section className="workspace-stack">
      <div className="sub-header dash-sub-header">
        <h2>{t.applicationsHeading}</h2>
        <span className="panel-copy">
          {t.runsLabel} <strong className="num">{items.length}</strong> | {t.sourceCvsLabel}{' '}
          <strong className="num">{sourceCvsCount}</strong>
        </span>
      </div>

      {items.length > 0 && (
        <div className="dash-toolbar">
          <div className="field-box dash-toolbar__search">
            <label htmlFor="dash-search" className="sr-only">
              {t.searchLabel}
            </label>
            <input
              id="dash-search"
              type="search"
              placeholder={t.searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="dash-toolbar__filters">
            <div className="seg dash-lang-seg" role="group" aria-label={t.filterLangAria}>
              {(['all', 'es', 'en'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  className={langFilter === code ? 'seg__btn is-active' : 'seg__btn'}
                  aria-pressed={langFilter === code}
                  onClick={() => setLangFilter(code)}
                >
                  {code === 'all' ? t.filterAll : code.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="dash-toolbar__sort">
              <label htmlFor="dash-sort" className="sr-only">
                {t.sortLabel}
              </label>
              <select
                id="dash-sort"
                className="dash-select"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
              >
                <option value="newest">{t.sortNewest}</option>
                <option value="score">{t.sortScore}</option>
                <option value="title">{t.sortTitle}</option>
              </select>
              <svg
                className="dash-select__chevron"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 6l4 4 4-4" />
              </svg>
            </div>
          </div>
        </div>
      )}

      {items.length > 0 && hasActiveFilters && (
        <div className="dash-filter-meta">
          <span className="panel-copy">
            {t.filteredCount(filteredItems.length, items.length)}
          </span>
          <button
            type="button"
            className="btn btn--quiet btn--compact"
            onClick={() => {
              setQuery('');
              setLangFilter('all');
            }}
          >
            {t.clearFiltersBtn}
          </button>
        </div>
      )}

      {items.length === 0 ? (
        <div className="sheet">
          <p className="panel-copy">{isComplete ? t.emptyReady : t.emptyIncomplete}</p>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="sheet dash-empty-filter">
          <p className="panel-copy">{t.emptyFilter}</p>
          <button
            type="button"
            className="btn btn--quiet btn--compact"
            onClick={() => {
              setQuery('');
              setLangFilter('all');
            }}
          >
            {t.clearFiltersBtn}
          </button>
        </div>
      ) : (
        <table className="index-table dash-index-table">
          <thead>
            <tr>
              <th scope="col">{t.colRole}</th>
              <th scope="col">{t.colMatch}</th>
              <th scope="col">{t.colLang}</th>
              <th scope="col">{t.colDate}</th>
              <th scope="col">{t.colActions}</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.map((item) => {
              const score = Math.max(0, Math.min(100, Math.round(item.ats_match_score || 0)));
              return (
                <tr key={item.id}>
                  <td className="dash-cell-role" data-label={t.colRole}>
                    <div className="dash-role-cell">
                      <a className="dash-role-link" href={`/tailor/${item.id}`}>
                        <span className="dash-role-link__copy">
                          <span className="dash-role-link__title">{item.job_title}</span>
                          {item.company_name && (
                            <span className="dash-role-link__company">{item.company_name}</span>
                          )}
                        </span>
                        {item.tailored_data?.onePage && (
                          <span className="badge">{t.onePageBadge}</span>
                        )}
                        <svg
                          className="dash-role-link__chevron"
                          width="18"
                          height="18"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M9 18l6-6-6-6" />
                        </svg>
                      </a>
                      {item.job_url && (
                        <a
                          className="dash-job-link"
                          href={item.job_url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {t.viewJobLink}
                        </a>
                      )}
                    </div>
                  </td>
                  <td className="num dash-cell-match" data-label={t.colMatch}>
                    <div className={score >= 80 ? 'match-cell match-cell--strong' : 'match-cell'}>
                      <span className="match-cell__value">{score}%</span>
                      <div className="ats-meter ats-meter--compact" aria-hidden="true">
                        <div
                          className={
                            score >= 80
                              ? 'ats-meter__fill ats-meter__fill--strong'
                              : 'ats-meter__fill'
                          }
                          style={{ transform: `scaleX(${score / 100})` }}
                        />
                      </div>
                    </div>
                  </td>
                  <td className="dash-cell-lang" data-label={t.colLang}>{item.language.toUpperCase()}</td>
                  <td className="num dash-cell-date" data-label={t.colDate}>
                    {formatShortDate(item.created_at, locale)}
                  </td>
                  <td className="dash-actions-cell" data-label={t.colActions}>
                    <div className="dash-row-actions">
                      <div className="dash-row-actions__main">
                        <a
                          className="btn btn--compact dash-action-open"
                          href={`/tailor/${item.id}`}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                          </svg>
                          <span>{t.editAction}</span>
                        </a>

                        <div className="dash-export-group">
                          <a
                            className="btn btn--quiet btn--compact dash-action-export"
                            href={`/api/tailor/${item.id}/download?format=pdf`}
                          >
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            <span>PDF</span>
                          </a>
                          <a
                            className="btn btn--quiet btn--compact dash-action-export"
                            href={`/api/tailor/${item.id}/download?format=docx`}
                          >
                            <svg
                              width="15"
                              height="15"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                              <polyline points="7 10 12 15 17 10" />
                              <line x1="12" y1="15" x2="12" y2="3" />
                            </svg>
                            <span>DOCX</span>
                          </a>
                        </div>
                      </div>

                      <div className="dash-row-actions__utils">
                        <button
                          type="button"
                          className="btn btn--quiet btn--compact dash-action-util"
                          aria-label={`${t.renameAction}: ${item.job_title}`}
                          title={t.renameAction}
                          onClick={() => openEditModal(item)}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                          </svg>
                          <span className="dash-action-util__label">{t.renameAction}</span>
                        </button>
                        <button
                          type="button"
                          className="btn btn--quiet btn--compact btn--danger dash-action-util"
                          aria-label={`${t.deleteAction}: ${item.job_title}`}
                          title={t.deleteAction}
                          onClick={() => setDeletingItem(item)}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                            <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                          </svg>
                          <span className="dash-action-util__label">{t.deleteAction}</span>
                        </button>
                      </div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {/* Edit Metadata Modal */}
      <dialog
        ref={editDialogRef}
        className="dash-dialog"
        aria-labelledby="dash-edit-title"
        onClose={() => {
          if (!savingEdit) setEditingItem(null);
        }}
        onClick={(e) => {
          if (e.target === editDialogRef.current && !savingEdit) {
            setEditingItem(null);
          }
        }}
      >
        <form className="entry dash-dialog__panel" onSubmit={handleSaveEdit} noValidate>
          <div className="entry__head">
            <h2 id="dash-edit-title" className="entry__title">
              {t.editModalTitle}
            </h2>
          </div>
          <div className="notebook dash-dialog__body">
            <p className="panel-copy">{t.editModalSub}</p>

            <div className="field-box">
              <label htmlFor="dash-edit-job-title">{t.editJobTitleLabel}</label>
              <input
                id="dash-edit-job-title"
                type="text"
                required
                value={editTitle}
                onChange={(e) => {
                  setEditTitle(e.target.value);
                  if (editError) setEditError('');
                }}
              />
            </div>

            <div className="field-box">
              <label htmlFor="dash-edit-company">{t.editCompanyLabel}</label>
              <input
                id="dash-edit-company"
                type="text"
                value={editCompany}
                onChange={(e) => setEditCompany(e.target.value)}
              />
            </div>

            <div className="field-box">
              <label htmlFor="dash-edit-url">{t.editJobUrlLabel}</label>
              <input
                id="dash-edit-url"
                type="url"
                inputMode="url"
                placeholder="https://..."
                value={editUrl}
                onChange={(e) => {
                  setEditUrl(e.target.value);
                  if (editError) setEditError('');
                }}
              />
            </div>

            {editError && (
              <p className="field-help field-help--error" role="alert">
                {editError}
              </p>
            )}

            <div className="dash-dialog__actions">
              <button
                type="button"
                className="btn btn--quiet"
                disabled={savingEdit}
                onClick={() => setEditingItem(null)}
              >
                {t.cancelBtn}
              </button>
              <button type="submit" className="btn btn--primary" disabled={savingEdit}>
                {savingEdit ? t.editSavingBtn : t.editSaveBtn}
              </button>
            </div>
          </div>
        </form>
      </dialog>

      {/* Delete Confirmation Modal */}
      <dialog
        ref={deleteDialogRef}
        className="dash-dialog"
        aria-labelledby="dash-delete-title"
        onClose={() => {
          if (!deleting) setDeletingItem(null);
        }}
        onClick={(e) => {
          if (e.target === deleteDialogRef.current && !deleting) {
            setDeletingItem(null);
          }
        }}
      >
        <div className="entry dash-dialog__panel">
          <div className="entry__head">
            <h2 id="dash-delete-title" className="entry__title">
              {t.deleteModalTitle}
            </h2>
          </div>
          <div className="notebook dash-dialog__body">
            <p className="panel-copy">
              {deletingItem ? t.deleteModalBody(deletingItem.job_title) : ''}
            </p>
            <div className="dash-dialog__actions">
              <button
                type="button"
                className="btn btn--quiet"
                disabled={deleting}
                onClick={() => setDeletingItem(null)}
              >
                {t.cancelBtn}
              </button>
              <button
                type="button"
                className="btn btn--quiet btn--danger"
                disabled={deleting}
                onClick={handleConfirmDelete}
              >
                {deleting ? t.deletingBtn : t.deleteConfirmBtn}
              </button>
            </div>
          </div>
        </div>
      </dialog>

      {/* Floating Toast Notification */}
      {toast && (
        <div
          className={
            toast.type === 'error'
              ? 'toast-feedback toast-feedback--error'
              : 'toast-feedback toast-feedback--success'
          }
          role={toast.type === 'error' ? 'alert' : 'status'}
          aria-live={toast.type === 'error' ? 'assertive' : 'polite'}
        >
          <span className="toast-feedback__copy">{toast.message}</span>
          <button
            type="button"
            className="toast-feedback__close"
            aria-label={t.closeToastAria}
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </section>
  );
}
