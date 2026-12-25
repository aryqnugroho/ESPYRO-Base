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
        className="key inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-surface pr-4 pl-3 text-sm font-medium whitespace-nowrap text-hangar shadow-rest hover:bg-strip"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" strokeWidth={1.8} aria-hidden="true" />
        <span>Kembali</span>
      </button>

      <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-[13px] text-body">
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
                  className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-medium text-body transition-colors duration-150 hover:text-navy hover:underline"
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
