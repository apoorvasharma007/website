import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../data/site';
import { formatDate } from './dates';

export type Page = CollectionEntry<'pages'>;
type Side = Page['data']['side'];

export interface TreeItem {
  label: string;
  href?: string;
  section?: string;
  soon?: boolean;
  children: TreeItem[];
}

export const sides = {
  tech: {
    label: 'Tech',
    dir: 'tech',
    intro: "My understanding of the tech topics I'm learning.",
  },
  fit: {
    label: 'Fitness',
    dir: 'fitness',
    intro: 'In the gym since 7 Jan 2019, and this is my 50 cents on training.',
  },
} as const;

/** The third section. Its pages live in src/content/pages/blog/, whichever side they are about. */
export const blog = { label: 'Blog', url: '/blog/', intro: 'Unfiltered opinions and unconfirmed theories.' } as const;

/** Pages on a side that are not Markdown files. They follow the last published article. */
const extras: Partial<Record<Side, { title: string; description: string; href: string }[]>> = {
  fit: [{ title: 'Personal Records', description: 'See my most recent lifts.', href: site.personalRecords }],
};

/** Articles still to be written, listed last. Drop a title from here once its page exists. */
const soon: Partial<Record<Side, string[]>> = {
  fit: ['Get Strong ASAP', 'Get Muscular ASAP', 'Touch My... Toe', 'I Kill You!', 'Death by Hanging', 'Calisthenics'],
};

const bySequence = (a: Page, b: Page) =>
  a.data.order - b.data.order || a.data.date.getTime() - b.data.date.getTime();

const maxDepth = 2;

function checkDepth(pages: Page[]) {
  for (const page of pages) {
    let depth = 0;
    for (let at = page; at.data.parent; depth++) {
      const parent = pages.find((p) => p.id === at.data.parent);
      if (!parent) throw new Error(`${page.id}: parent "${at.data.parent}" is not a published page`);
      at = parent;
    }
    if (depth > maxDepth) {
      throw new Error(`${page.id} sits ${depth} levels under its first page. The limit is ${maxDepth} (book, section, chapter).`);
    }
  }
}

export async function getPublished() {
  const all = await getCollection('pages', ({ data }) => data.status === 'Published');
  checkDepth(all);
  return all.sort(bySequence);
}

export const pageUrl = (page: Page) => `/${page.id}/`;

const sideUrl = (side: Side) => `/${sides[side].dir}/`;

const rootsOf = (pages: Page[], side: Side) =>
  pages.filter((p) => p.data.side === side && p.data.type !== 'Blog' && !p.data.parent);

export interface ListItem {
  title: string;
  description?: string;
  /** Missing on an article that is still to come. */
  href?: string;
  meta?: string;
}

/** What Tech or Fitness opens on: published articles, then its other pages, then the titles to come. */
export const sideItems = (pages: Page[], side: Side): ListItem[] => [
  ...rootsOf(pages, side).map((p) => ({ title: p.data.title, description: p.data.description, href: pageUrl(p) })),
  ...(extras[side] ?? []),
  ...(soon[side] ?? []).map((title) => ({ title })),
];

/** Every post, newest first. */
export const blogItems = (pages: Page[]): ListItem[] =>
  pages
    .filter((p) => p.data.type === 'Blog')
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime())
    .map((p) => ({
      title: p.data.title,
      description: p.data.description,
      href: pageUrl(p),
      meta: formatDate(p.data.date),
    }));

export const childrenOf = (pages: Page[], page: Page) =>
  pages.filter((p) => p.data.parent === page.id);

export function siblingsOf(pages: Page[], page: Page) {
  return pages.filter(
    (p) =>
      p.data.parent === page.data.parent &&
      p.data.type === page.data.type &&
      (p.data.type === 'Blog' || p.data.side === page.data.side),
  );
}

function nodeOf(pages: Page[], page: Page): TreeItem {
  return {
    label: page.data.title,
    href: pageUrl(page),
    children: childrenOf(pages, page).map((child) => nodeOf(pages, child)),
  };
}

export function sideTree(pages: Page[], side: Side): TreeItem {
  return {
    label: sides[side].label,
    href: sideUrl(side),
    children: [
      ...rootsOf(pages, side).map((p) => nodeOf(pages, p)),
      ...(extras[side] ?? []).map(({ title, href }) => ({ label: title, href, children: [] })),
      ...(soon[side] ?? []).map((label) => ({ label, soon: true, children: [] })),
    ],
  };
}

export const blogNode: TreeItem = { label: blog.label, href: blog.url, section: blog.url, children: [] };

export const holds = (node: TreeItem, href: string): boolean =>
  node.href === href ||
  Boolean(node.section && href.startsWith(node.section)) ||
  node.children.some((child) => holds(child, href));

export function crumbsOf(pages: Page[], page: Page) {
  const trail: { label: string; href?: string }[] = [];
  for (let at: Page | undefined = page; at; at = pages.find((p) => p.id === at!.data.parent)) {
    trail.unshift({ label: at.data.title, href: at === page ? undefined : pageUrl(at) });
  }
  const { side, type } = page.data;
  const section = type === 'Blog' ? { label: blog.label, href: blog.url } : { label: sides[side].label, href: sideUrl(side) };
  return [section, ...trail];
}

export { formatDate };
