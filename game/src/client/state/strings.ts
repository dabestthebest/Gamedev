/// <reference types="vite/client" />
export const strings: Readonly<Record<string, string | undefined>> = Object.assign(
  {},
  ...Object.values(
    import.meta.glob<Record<string, string>>('../../../data/i18n/en/*.json', {
      eager: true,
      import: 'default',
    }),
  ),
);

export const cityNameText = (key: string | null | undefined) =>
  key === 'CITY_NAME_GENERIC' ? 'Colony' : key == null ? undefined : (strings[key] ?? key);
