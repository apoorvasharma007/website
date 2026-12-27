// `npm test` sets TEST_PAGES, which adds the sample pages in tests/pages so the suite can check layouts
// that no live page uses today, such as books, code blocks and tables. No other build sees them.
export const contentDirs = ['src/content/pages', ...(process.env.TEST_PAGES ? ['tests/pages'] : [])];
