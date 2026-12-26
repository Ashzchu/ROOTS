/** Homepage copy — the three sections a first-time visitor reads. */

export interface HomeSection {
  /** Anchor id and React key. */
  id: string;
  /** Two-digit numeral printed in earth ink beside the label. */
  index: string;
  /** Tracked uppercase micro-label above the title. */
  label: string;
  title: string;
  body: string;
  /** Short facets shown as a hairline index under the paragraph.
   *  The separator is carried on the item so it can never orphan on a wrap. */
  points: { label: string; separator?: boolean }[];
  image: string;
  alt: string;
  cta: { label: string; to: string };
}

export const homeSections: HomeSection[] = [
  {
    id: 'discover',
    index: '01',
    label: 'Discover',
    title: 'Discover the World',
    body: 'Explore cultural stories through an interactive geographical map. Move across regions to find the songs, festivals, recipes and memories that belong to each place — and see how far a tradition has travelled from where it began.',
    points: [{ label: 'Interactive map' }, { label: 'By region', separator: true }, { label: 'By tradition', separator: true }],
    image: '/sketchbook/section-map.webp',
    alt: 'Ink and watercolour map on aged parchment, showing coastlines, mountain ranges and rivers beneath a compass rose, with a fern specimen in one corner.',
    cta: { label: 'Open the map', to: '/explore' },
  },
  {
    id: 'preserve',
    index: '02',
    label: 'Preserve',
    title: 'Preserve Our Heritage',
    body: 'Contribute folklore, festivals, traditions, arts, cuisine and oral histories. Add what you know in your own words and in your own language — a grandparent’s song, a dish no one wrote down, a rite that has already changed twice in your lifetime.',
    points: [
      { label: 'Folklore' },
      { label: 'Festivals', separator: true },
      { label: 'Oral history', separator: true },
      { label: 'Arts & cuisine', separator: true },
    ],
    image: '/sketchbook/section-preserve.webp',
    alt: 'Ink and wash study of an open field notebook with a pencil and ink bottle, beside a pressed flower, a clay bowl and a tied sheaf of grain.',
    cta: { label: 'Contribute a story', to: '/contribute' },
  },
  {
    id: 'understand',
    index: '03',
    label: 'Understand',
    title: 'Understand Our Stories',
    body: 'Discover how multiple community accounts help identify recurring cultural narratives while preserving different versions. Where tellings agree, a shared story comes into view; where they differ, they are kept side by side rather than reconciled into one.',
    points: [
      { label: 'Many accounts' },
      { label: 'Shared narratives', separator: true },
      { label: 'Versions kept apart', separator: true },
    ],
    image: '/sketchbook/section-stories.webp',
    alt: 'Ink study of branching, vine-like threads linking small circular nodes into a network, drawn in the manner of a botanical genealogy.',
    cta: { label: 'Explore the stories', to: '/explore' },
  },
];

/**
 * The epistemological caveat the homepage must state plainly: agreement among
 * many accounts is evidence of a shared narrative, not of what happened.
 */
export const consensusNote = {
  label: 'A note on consensus',
  title: 'Agreement is not the same as evidence.',
  body: 'ROOTS records what communities remember. When many accounts agree, we can point to a recurring cultural narrative — but cultural consensus does not necessarily establish historical truth. Different versions are kept as their contributors gave them, and the pattern is shown as a pattern, not as a verdict.',
};
