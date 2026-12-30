import { Linking } from 'react-native';

/** Where the pages in the site folder are, and who answers. Set in eas.json before launch. */
const SITE = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/+$/, '');
export const SUPPORT = process.env.EXPO_PUBLIC_SUPPORT_EMAIL;

export type Page = 'terms' | 'privacy' | 'health-data' | 'support';
/** Null until the website is online. */
export const pageUrl = (page: Page) => (SITE ? `${SITE}/${page}.html` : null);
export const openPage = (page: Page) => { const url = pageUrl(page); if (url) Linking.openURL(url).catch(() => {}); };
