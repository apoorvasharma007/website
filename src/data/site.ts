export const site = {
  name: 'Apoorva Sharma',
  description:
    'Apoorva Sharma. Software engineering and gym stuff. Projects, articles, and notes so future me stops googling the same things.',
  email: 'apoorva.c.sharma@gmail.com',
  resume: '/resume.pdf',
  youtube: 'https://www.youtube.com/@apoorvasharma.7',
  instagram: 'https://www.instagram.com/apoorvasharma.7',
  github: 'https://github.com/apoorvasharma007',
  dashboard: '/fitness/dashboard/',
  /** traininglogs' public answer: only the lifts and workout days the dashboard shows. Needs no key. */
  dashboardData: 'https://traininglogs-875429444117.us-east1.run.app/public/dashboard',
} as const;

export const nav = [
  { label: 'Tech', href: '/tech/' },
  { label: 'Fitness', href: '/fitness/' },
  { label: 'Blog', href: '/blog/' },
  { label: 'About', href: '/about/', secondary: true },
  { label: 'Contact', href: '/contact/', secondary: true },
] as const;
