import type { ReactNode } from 'react';
import { BRAND_ASSETS } from '../../config/brandAssets';
import { Contours, Star } from '../../components/ui/AviationMotifs';

/** Hangar panel with the logo and the yellow star beside a white form. Shared by Login and Register. */
export function AuthFrame({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description: string;
  /** Extra panel content, desktop only */
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="chart-ground flex min-h-screen flex-col items-center justify-center p-4 sm:p-6 lg:p-8">
      <div className="grid w-full max-w-[960px] grid-cols-1 overflow-hidden rounded-tile bg-surface shadow-overlay lg:grid-cols-12">
        <section className="relative isolate flex flex-col overflow-hidden bg-hangar p-6 text-surface sm:p-8 lg:col-span-5 lg:p-10">
          <Contours className="-z-10 text-haze opacity-15" />
          <Star className="absolute top-5 -right-7 -z-10 size-26 text-signal lg:top-24 lg:-right-16 lg:size-60" />

          <div className="flex items-center gap-3">
            <img
              src={BRAND_ASSETS.navMarkWhite}
              alt=""
              width={52}
              height={36}
              fetchPriority="high"
              className="h-9 w-auto object-contain"
            />
            <img
              src={BRAND_ASSETS.navWordWhite}
              alt="ESPYRO"
              width={105}
              height={26}
              fetchPriority="high"
              className="h-[26px] w-auto object-contain"
            />
          </div>

          <h1 className="mt-8 font-display text-[28px] leading-[1.1] font-semibold tracking-[-0.035em] text-surface lg:mt-auto lg:pt-64 lg:text-4xl">
            {title}
          </h1>
          <p className="mt-3 max-w-[40ch] text-sm leading-relaxed text-haze">{description}</p>

          {aside && <div className="mt-6 hidden lg:block">{aside}</div>}

          <div className="mt-8 hidden items-center gap-2.5 lg:flex">
            <img src={BRAND_ASSETS.pensCompact} alt="" width={26} height={24} className="h-6 w-auto shrink-0 object-contain" />
            <span className="text-xs text-haze">Politeknik Elektronika Negeri Surabaya</span>
          </div>
        </section>

        <main className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-7">{children}</main>
      </div>

      <div className="mt-5 flex items-center gap-2 lg:hidden">
        <img
          src={BRAND_ASSETS.pensCompact}
          alt=""
          width={22}
          height={20}
          loading="lazy"
          className="h-5 w-auto object-contain"
        />
        <span className="text-xs text-body">Politeknik Elektronika Negeri Surabaya</span>
      </div>
    </div>
  );
}
