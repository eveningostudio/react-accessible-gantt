/** Locale helpers on top of `Intl`, with cached formatters. */

const cache = new Map<string, Intl.DateTimeFormat>();

/** A cached `Intl.DateTimeFormat` that formats day numbers (UTC midnight dates). */
export function dateFormat(
  locale: string | undefined,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = `${locale ?? ''}|${JSON.stringify(options)}`;
  let format = cache.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' });
    cache.set(key, format);
  }
  return format;
}

interface WeekInfo {
  firstDay: number;
  weekend: number[];
}

function weekInfo(locale: string | undefined): WeekInfo | undefined {
  try {
    const tag = locale ?? new Intl.DateTimeFormat().resolvedOptions().locale;
    const intlLocale = new Intl.Locale(tag) as Intl.Locale & {
      getWeekInfo?: () => WeekInfo;
      weekInfo?: WeekInfo;
    };
    // `getWeekInfo()` is the standard; some engines shipped the `weekInfo` getter first.
    return intlLocale.getWeekInfo?.() ?? intlLocale.weekInfo;
  } catch {
    return undefined;
  }
}

/** First day of the week for a locale (0 = Sunday). Monday when the engine cannot tell. */
export function localeWeekStart(locale: string | undefined): number {
  const info = weekInfo(locale);
  return info ? info.firstDay % 7 : 1;
}

/** Weekend days for a locale (0 = Sunday). Saturday and Sunday when the engine cannot tell. */
export function localeWeekend(locale: string | undefined): number[] {
  const info = weekInfo(locale);
  return info ? info.weekend.map((d) => d % 7) : [6, 0];
}
