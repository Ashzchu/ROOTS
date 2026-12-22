/**
 * The six cultural categories of the ROOTS atlas.
 *
 * Each carries its own colour (drawn from the sketchbook's own pigments, never
 * neon) and its own marker shape, so categories are distinguishable without
 * relying on colour alone — which matters for colour-vision accessibility.
 */

export type CategoryId =
  | 'folklore'
  | 'festivals'
  | 'traditions'
  | 'arts'
  | 'cuisine'
  | 'oral';

export interface Category {
  id: CategoryId;
  /** Label as shown in filters, legends, panels and pins. */
  label: string;
  /** Marker shape used on the map. */
  shape: 'circle' | 'diamond' | 'triangle' | 'square' | 'hexagon' | 'star';
  /** Muted pigment, keyed to the sketchbook palette. */
  color: string;
  /** Darker ink for outline and text on parchment. */
  ink: string;
  /** One-line definition, shown in the legend tooltip. */
  blurb: string;
}

export const categories: Category[] = [
  {
    id: 'folklore',
    label: 'Folklore',
    shape: 'circle',
    color: '#4a6a52',
    ink: '#2f4436',
    blurb: 'Myth, legend, folk tales and the songs that carry them.',
  },
  {
    id: 'festivals',
    label: 'Festivals',
    shape: 'diamond',
    color: '#b4562f',
    ink: '#7d3a1f',
    blurb: 'Rites, processions and seasonal celebrations.',
  },
  {
    id: 'traditions',
    label: 'Traditions',
    shape: 'triangle',
    color: '#8a6a2f',
    ink: '#5f4718',
    blurb: 'Practices, performance and customary knowledge.',
  },
  {
    id: 'arts',
    label: 'Arts and Crafts',
    shape: 'square',
    color: '#7b5b8f',
    ink: '#543a64',
    blurb: 'Making: textiles, painting, carving, ceramics.',
  },
  {
    id: 'cuisine',
    label: 'Cuisine',
    shape: 'hexagon',
    color: '#a05a52',
    ink: '#6f3a34',
    blurb: 'Dishes, ingredients and the occasions they belong to.',
  },
  {
    id: 'oral',
    label: 'Oral Histories',
    shape: 'star',
    color: '#3f6b7a',
    ink: '#28474f',
    blurb: 'Testimony, recounting and spoken memory.',
  },
];

export const categoryById: Record<CategoryId, Category> = categories.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CategoryId, Category>,
);

export const categoryIds = categories.map((c) => c.id);
