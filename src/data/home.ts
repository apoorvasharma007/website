// Every line here is Apoorva's own wording. Tech, Fitness and Building Tech were settled on 2026-12-27.
export const heroScenes = [
  {
    side: 'tech',
    lead: 'i like',
    phrase: 'Building Tech',
    caption: 'Software engineer working on cloud cost optimisation, interested in fitness tech and AI',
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

/** `description` is the short line on Home, with no period. `overview` opens the section's own page. */
export const sideRows = [
  {
    side: 'tech',
    word: 'Tech',
    href: '/tech/',
    description: 'Learning to build apps by building them',
    overview:
      "Building applications with AI is really fun, but making them useful is surprisingly tricky! Here's what I have been up to.",
  },
  {
    side: 'fit',
    word: 'Fitness',
    href: '/fitness/',
    description: 'What I know about training',
    overview:
      'My n=1 experiment in training, in the gym and outside. These are my 50 cents on the art and science of movement.',
  },
  {
    side: 'blog',
    word: 'Blog',
    href: '/blog/',
    description: 'Unfiltered opinions and unconfirmed theories',
    overview: 'Unfiltered opinions and unconfirmed theories.',
  },
] as const;
