import { Link, useNavigate } from 'react-router';
import { ArrowLeft } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  to?: string;
}

export function PageBreadcrumb({
  items,
  fallbackTo = '/',
}: {
  items: BreadcrumbItem[];
  fallbackTo?: string;
}) {
  const navigate = useNavigate();

  function handleBack() {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate(fallbackTo);
    }
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-2.5 md:flex-nowrap">
      <button
        type="button"
        onClick={handleBack}
        className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-[2px] border border-chart bg-surface px-3 font-sans text-xs font-medium whitespace-nowrap text-navy transition-colors duration-150 hover:border-navy hover:bg-strip sm:min-h-11 sm:px-2.5"
      >
        <ArrowLeft className="h-3.5 w-3.5 shrink-0" strokeWidth={1.6} aria-hidden="true" />
        <span>Kembali</span>
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-xs text-muted">
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <span key={`${item.label}-${idx}`} className={`flex items-center gap-1.5 ${isLast ? 'min-w-0' : 'shrink-0'}`}>
              {idx > 0 && (
                <span aria-hidden="true" className="shrink-0 text-chart">
                  /
                </span>
              )}
              {item.to && !isLast ? (
                <Link
                  to={item.to}
                  className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-medium text-muted transition-colors duration-150 hover:text-navy hover:underline"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="truncate font-medium text-ink"
                >
                  {item.label}
                </span>
              )}
            </span>
          );
        })}
      </nav>
    </div>
  );
}
