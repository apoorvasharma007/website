// Captions are Apoorva's own wording (2026-10-16).
export const heroScenes = [
  {
    side: 'tech',
    lead: 'i like',
    phrase: 'Building Tech',
    caption: 'Cloud backends, AI agents, DevOps, mobile apps and a smaller cloud bill to name a few.',
    art: '/art/whack-a-bug.svg',
  },
  {
    side: 'fit',
    lead: 'i love',
    phrase: 'Working Out',
    caption: 'Squats, pull-ups, rings, wrestling and a lot of falling over.',
    art: '/art/clean-and-jerk.svg',
  },
] as const;

/** Each description also opens its section's own page, so changing it here changes both. */
export const sideRows = [
  {
    side: 'tech',
    word: 'Tech',
    href: '/tech/',
    description: 'Software engineering, AI, projects and tutorials. Hop on for the ride.',
  },
  {
    side: 'fit',
    word: 'Fitness',
    href: '/fitness/',
    description: 'How to get freakishly strong, fast, bendy, jumpy, flippy, and move like the wind.',
  },
  {
    side: 'blog',
    word: 'Blog',
    href: '/blog/',
    description: 'Unfiltered opinions and unconfirmed theories.',
  },
] as const;
