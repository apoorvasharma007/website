import { getCollection, type CollectionEntry } from 'astro:content';
import { site } from '../data/site';

export type Page = CollectionEntry<'pages'>;
type Side = Page['data']['side'];

export interface TreeItem {
  label: string;
  href?: string;
  section?: string;
  external?: boolean;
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

interface Group {
  label: string;
  blurb: string;
  type?: Page['data']['type'];
  /** Folder under the side. A group with one gets its own list page there. */
  dir?: string;
  /** A page of its own, here or on another site. */
  href?: string;
  soon?: string[];
}

const groups: Record<Side, Group[]> = {
  tech: [
    { label: 'Knowledge Base', blurb: "Deep dives on what I've learned.", type: 'Knowledge Base', dir: 'knowledge-base' },
    { label: 'Projects', blurb: 'Code that solves problems I face.', type: 'Project', dir: 'projects' },
    { label: 'Demos', blurb: "Can't host it live? Here's a demo.", type: 'Demo', dir: 'demos' },
    { label: 'Tutorials', blurb: 'Stuff you might find useful.', type: 'Tutorial', dir: 'tutorials' },
    { label: 'Blog', blurb: 'Watching my ideas evolve.', type: 'Blog' },
  ],
  fit: [
    {
      label: 'Knowledge Base',
      blurb: 'Training, nutrition, programming.',
      type: 'Knowledge Base',
      dir: 'knowledge-base',
      // Chapters still to be written. Drop a title from here once its page exists.
      soon: [
        'Get Strong ASAP',
        'Get Muscular ASAP',
        'Touch My... Toe',
        'I Kill You!',
        'Death by Hanging',
        'Calisthenics',
      ],
    },
    { label: 'Programs', blurb: 'Plans I follow, with sources.', type: 'Program', dir: 'programs' },
    { label: 'Personal Records', blurb: 'See my most recent lifts.', href: site.personalRecords },
    { label: 'Blog', blurb: 'Watching my ideas evolve.', type: 'Blog' },
  ],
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

const isExternal = (href?: string) => Boolean(href?.startsWith('http'));

const blogUrl = (side: Side) => `/${sides[side].dir}/blog/`;

const groupUrl = (side: Side, group: Group) =>
  group.type === 'Blog' ? blogUrl(side) : `/${sides[side].dir}/${group.dir}/`;

const rootsOf = (pages: Page[], side: Side, group: Group) =>
  pages.filter((p) => p.data.side === side && p.data.type === group.type && !p.data.parent);

/** Every group that has pages, or titles on the way, with what its list page shows. */
export function groupLists(pages: Page[]) {
  return (Object.keys(groups) as Side[]).flatMap((side) =>
    groups[side].flatMap((group) => {
      const { label, blurb, dir, soon = [] } = group;
      const items = rootsOf(pages, side, group);
      return dir && items.length + soon.length > 0
        ? [{ side, dir, label, blurb, url: groupUrl(side, group), items, soon }]
        : [];
    }),
  );
}

export const blogPosts = (pages: Page[], side?: Side) =>
  pages
    .filter((p) => p.data.type === 'Blog' && (!side || p.data.side === side))
    .sort((a, b) => b.data.date.getTime() - a.data.date.getTime());

export const childrenOf = (pages: Page[], page: Page) =>
  pages.filter((p) => p.data.parent === page.id);

export function siblingsOf(pages: Page[], page: Page) {
  return pages.filter(
    (p) => p.data.parent === page.data.parent && p.data.side === page.data.side && p.data.type === page.data.type,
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
  const { label, dir } = sides[side];
  const overview: TreeItem = { label: 'Overview', href: `/${dir}/`, children: [] };
  const groupNodes = groups[side].map<TreeItem>((group) => {
    if (group.href) return { label: group.label, href: group.href, external: isExternal(group.href), children: [] };
    if (group.type === 'Blog') {
      const posts = blogPosts(pages, side);
      return posts.length > 0
        ? { label: group.label, href: blogUrl(side), section: blogUrl(side), children: [] }
        : { label: group.label, soon: true, children: [] };
    }
    const soon = (group.soon ?? []).map((label) => ({ label, soon: true, children: [] }));
    const children = [...rootsOf(pages, side, group).map((p) => nodeOf(pages, p)), ...soon];
    return children.length > 0
      ? { label: group.label, href: groupUrl(side, group), children }
      : { label: group.label, soon: true, children };
  });
  return { label, children: [overview, ...groupNodes] };
}

export function overviewRows(pages: Page[], side: Side) {
  return groups[side].map((group) => {
    const { label, blurb, href, soon = [] } = group;
    const listed = rootsOf(pages, side, group).length + soon.length > 0 ? groupUrl(side, group) : undefined;
    return { label, blurb, href: href ?? listed, external: isExternal(href) };
  });
}

export const holds = (node: TreeItem, href: string): boolean =>
  node.href === href ||
  Boolean(node.section && href.startsWith(node.section)) ||
  node.children.some((child) => holds(child, href));

export function crumbsOf(pages: Page[], page: Page) {
  const trail: { label: string; href?: string }[] = [];
  for (let at: Page | undefined = page; at; at = pages.find((p) => p.id === at!.data.parent)) {
    trail.unshift({ label: at.data.title, href: at === page ? undefined : pageUrl(at) });
  }
  const group = groups[page.data.side].find((g) => g.type === page.data.type)!;
  return [{ label: sides[page.data.side].label, href: `/${sides[page.data.side].dir}/` }, { label: group.label, href: groupUrl(page.data.side, group) }, ...trail];
}

export { formatDate } from './dates';
