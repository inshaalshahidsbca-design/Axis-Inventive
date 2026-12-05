// Headings, intros and button labels on the Services page, the Portfolio page and every
// service page. Editable in the admin panel (Page text). Saved values live in
// portfolio-content.json under "pages"; anything left empty falls back to these defaults.
// In headings: a new line = line break, _words_ = highlighted words. {count} = number of services.
export const PAGE_TEXT = [
  { group: 'Services page', fields: [
    ['servicesHeading', 'Top heading', 'Ideas into spaces.\nProducts.\n_Possibilities._', 'heading'],
    ['servicesIntro', 'Intro under the heading', '{count} creative and technical disciplines. One studio to bring your vision to life.', 'text'],
    ['servicesJumpLabel', 'Scroll link', 'Find your starting point', 'short'],
    ['servicesListHeading', 'List heading', 'Different disciplines.\nConnected thinking.', 'heading'],
    ['servicesListIntro', 'List intro', 'Explore each discipline, look through the work, and find the right starting point for your idea.', 'text'],
    ['servicesCardLink', 'Link on each service card', 'Explore service & portfolio', 'short'],
    ['servicesCtaHeading', 'Bottom heading', "Big idea?\nLet's build it together.", 'heading'],
    ['servicesCtaText', 'Bottom text', "Tell us what you have in mind. We'll help connect the right capabilities to your project.", 'text'],
    ['servicesCtaButton', 'Bottom button', 'Discuss your project', 'short']
  ] },
  { group: 'Portfolio page', fields: [
    ['portfolioKicker', 'Small label above the heading', 'SELECTED WORK / AXIS INVENTIVE', 'short'],
    ['portfolioHeading', 'Top heading', 'Our creative\n_works._', 'heading'],
    ['portfolioIntro', 'Intro under the heading', 'Spaces, experiences, and digital ideas.\nExplore the work through a different lens.', 'text'],
    ['portfolioExploreLabel', 'Scroll link', 'Explore the collection', 'short'],
    ['portfolioHeroImages', 'Background photos (one path per line)', 'assets/heroes/portfolio-team-brainstorm.jpg\nassets/portfolio/admin-building-exterior.jpg\nassets/portfolio/3d-animation-healthcare.jpg\nassets/heroes/ux-ui-design.jpg', 'images'],
    ['collectionKicker', 'Collection label', 'THE COLLECTION', 'short'],
    ['collectionText', 'Collection text', 'Choose your perspective.', 'short'],
    ['caseKicker', 'Case studies label', 'CASE STUDIES', 'short'],
    ['caseHeading', 'Case studies heading', 'How we helped our clients.', 'heading'],
    ['caseIntro', 'Case studies intro', 'Real projects from our studio — what each business needed, and what we delivered.', 'text'],
    ['filterLabel', 'Filter label', 'Filter by service', 'short'],
    ['filterAll', '"All" filter button', 'All services', 'short'],
    ['caseHelpedLabel', 'Label above each case text', 'How we helped', 'short'],
    ['caseSimilarLabel', 'Link on each case', 'Start a similar project', 'short'],
    ['caseEmpty', 'Message when a filter has no work', 'No case studies for this service yet. Choose another service or view all work.', 'text']
  ] },
  { group: 'Every service page', fields: [
    ['heroPortfolioLabel', 'Top button', 'View portfolio', 'short'],
    ['heroQuoteLabel', 'Top link (unless the service sets its own)', 'Start a project', 'short'],
    ['capabilitiesKicker', 'Features label', '01 / THE POSSIBILITIES', 'short'],
    ['capabilitiesHeading', 'Features heading', 'From first idea\nto final detail.', 'heading'],
    ['workKicker', 'Portfolio label', '02 / PORTFOLIO', 'short'],
    ['workHeading', 'Portfolio heading', 'A closer look.', 'heading'],
    ['workIntro', 'Portfolio intro', 'Our work in this discipline — and how it helps the businesses we work with.', 'text'],
    ['viewPortfolioLabel', 'Portfolio button', 'View our portfolio', 'short'],
    ['viewProjectLabel', 'Button on slider images', 'View project', 'short'],
    ['playVideoLabel', 'Button on slider videos', 'Play video', 'short'],
    ['storyButton', 'Story button', 'Read the full story', 'short'],
    ['processKicker', 'Process label', '03 / WORKING TOGETHER', 'short'],
    ['ctaKicker', 'Bottom label', 'YOUR IDEA. OUR NEXT CONVERSATION.', 'short'],
    ['ctaHeading', 'Bottom heading', 'What will we\n_create together?_', 'heading'],
    ['ctaButton', 'Bottom button (unless the service sets its own)', 'Discuss your project', 'short'],
    ['previousLabel', 'Previous service link', '← PREVIOUS SERVICE', 'short'],
    ['nextLabel', 'Next service link', 'NEXT SERVICE →', 'short']
  ] }
];
export const PAGE_DEFAULTS = Object.fromEntries(PAGE_TEXT.flatMap(group => group.fields.map(([key, , value]) => [key, value])));
export const PAGE_LIMITS = Object.fromEntries(PAGE_TEXT.flatMap(group => group.fields.map(([key, , , kind]) => [key, { short: 80, heading: 160, text: 400, images: 1200 }[kind]])));
