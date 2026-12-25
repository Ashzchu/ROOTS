/**
 * The ROOTS digital library — seven organised collections over the same
 * cultural inventory the atlas, search and inventory pages read from
 * (`src/mock/atlas.ts`).
 *
 * A collection is an editorial grouping, not a category: every record sits on
 * exactly one shelf here, so the 41 records are each shelved once. The
 * assignment follows the dominant character of the telling —
 * `Indigenous Knowledge` gathers knowledge systems held in their own tongues
 * (Ifá verses, Dongba pictographs, joik, yukar, subak water-rites), which is
 * why a few records sit apart from their inventory category on this shelf.
 * Each record keeps its own category, attribution and contributors; nothing
 * about a record changes by being shelved here.
 */

import { getStory, isUsingMockData, stories, type StoryRecord } from '../services/folkloreService';
import type { CategoryId } from '../map/categories';

export interface LibraryCollection {
  id: string;
  /** Roman numeral shown in the cover kicker, as in the reference manuals. */
  numeral: string;
  /** Collection name, e.g. "Folklore Archives". */
  name: string;
  /** Short line under the cover title. */
  subtitle: string;
  /** Topics line along the foot of the cover. */
  footer: string;
  /** Painted cover plate, generated for this collection (see README). */
  cover: string;
  /** Deep pigment of the physical book — the back board and page edges. */
  coverColor: string;
  /** Ink used for the lettering laid over the plate. */
  coverInk: string;
  /** Opening paragraph of the collection's detail panel. */
  description: string;
  /** How the accounts in this collection are kept, attribution and all. */
  keeping: string;
  /** Records shelved in this collection, in shelf order. */
  storyIds: string[];
  /** The telling featured in the panel and opened by "Begin reading". */
  featuredId: string;
}

export const collections: LibraryCollection[] = [
  {
    id: 'folklore-archives',
    numeral: 'I',
    name: 'Folklore Archives',
    subtitle: 'Tricksters, Wanderers & Chained Heroes',
    footer: 'Myth · Epic · Tale',
    cover: '/library-covers/folklore-archives.jpg',
    coverColor: '#44513a',
    coverInk: '#33402c',
    description:
      'The archive’s oldest shelf — trickster tales told at the turn of the farming year, an epic of a hero chained for stealing fire, settlers’ sagas copied by hand across centuries, and the wandering songs of Bengal. These are the stories told to explain the world, poke fun at it, and carry it through the night.',
    keeping:
      'Each telling here is kept with its tellers’ names where permission was given. Where attribution is withheld, the record is held in trust and no names are shown anywhere in the library.',
    storyIds: [
      'baul-songs-birbhum',
      'icelandic-sagas-reykjavik',
      'atuq-quechua-tales',
      'amirani-epic-kutaisi',
    ],
    featuredId: 'baul-songs-birbhum',
  },
  {
    id: 'traditional-stories',
    numeral: 'II',
    name: 'Traditional Stories',
    subtitle: 'Histories Carried in Performance',
    footer: 'Theatre · Rite · Song · Dance',
    cover: '/library-covers/traditional-stories.jpg',
    coverColor: '#6e5426',
    coverInk: '#54401c',
    description:
      'Stories and histories that are not shelved but performed — shadow epics voiced all night by a single puppeteer, verses turned by whirling bodies, court music remembered after the court that commissioned it, and a circle game whose song sets the pace of the fight.',
    keeping:
      'Performances are recorded with the performers’ and presses’ consent where permission was given; master–student lineages are named in the record’s keeping note.',
    storyIds: [
      'wayang-kulit-yogyakarta',
      'sema-konya',
      'pizzica-galatina',
      'flamenco-triana',
      'nha-nhac-hue',
      'capoeira-santo-amaro',
    ],
    featuredId: 'wayang-kulit-yogyakarta',
  },
  {
    id: 'historical-accounts',
    numeral: 'III',
    name: 'Historical Accounts',
    subtitle: 'Dishes Kept as Documents',
    footer: 'Season · Hearth · Table',
    cover: '/library-covers/historical-accounts.jpg',
    coverColor: '#7c4a3a',
    coverInk: '#5f3125',
    description:
      'Documented accounts of dishes and their making, kept as records of place and season — a sauce of toasted chillies stirred for hours in Puebla, young jackfruit darkened in palm sugar in Yogyakarta, coffee grounds read for fortunes in Istanbul, and a feast served in a fixed order on a banana leaf.',
    keeping:
      'Recipes and foodways are contributed by cooks, collectives and kitchens, and are kept with their occasions intact — who eats this, when, and in what order matters as much as the ingredients.',
    storyIds: [
      'onam-sadya-cheruthuruthy',
      'mole-poblano-puebla',
      'ceviche-lima',
      'gudeg-yogyakarta',
      'orecchiette-bari',
      'turkish-coffee-istanbul',
      'shojin-ryori-kyoto',
    ],
    featuredId: 'onam-sadya-cheruthuruthy',
  },
  {
    id: 'regional-festivals',
    numeral: 'IV',
    name: 'Regional Festivals',
    subtitle: 'Processions of the Year',
    footer: 'Torch · Drum · River · Snow',
    cover: '/library-covers/regional-festivals.jpg',
    coverColor: '#8a4630',
    coverInk: '#63351f',
    description:
      'The year, processionalled — torches carried through the fields around Yunnan cattle, tabots borne to the water at Lalibela, a month of rites around a hand-drawn float in Kyoto, pilgrims climbing to a glacier with their own dances, and vigils kept with candles and marigolds in Pátzcuaro.',
    keeping:
      'Festival accounts are contributed by the bodies that carry them — float associations, parish and pilgrimage archives, cultural centres — or held in trust where contributors asked not to be named.',
    storyIds: [
      'osun-osogbo-festival',
      'timkat-lalibela',
      'qoyllur-riti-ocongate',
      'gion-matsuri-kyoto',
      'noche-de-muertos-patzcuaro',
      'torch-festival-yunnan',
    ],
    featuredId: 'osun-osogbo-festival',
  },
  {
    id: 'oral-histories',
    numeral: 'V',
    name: 'Oral Histories',
    subtitle: 'Memory Sung Aloud',
    footer: 'Voice · Breath · Harmony',
    cover: '/library-covers/oral-histories.jpg',
    coverColor: '#33555f',
    coverInk: '#2b464e',
    description:
      'Memory held in the voice alone — unaccompanied singing with an ornate, personal line and no fixed tempo, two singers breathing rhythmically against each other until one laughs, and three-part polyphony in which each separate voice is a tradition of its own, held by region.',
    keeping:
      'These are sung accounts, recorded with the singers’ consent where permission was given. A joik or a sean-nós line belongs to its singer; the library keeps the recording, not the ownership.',
    storyIds: [
      'sean-nos-carraroe',
      'katajjaq-iqaluit',
      'georgian-polyphony-kutaisi',
    ],
    featuredId: 'sean-nos-carraroe',
  },
  {
    id: 'traditional-arts-and-crafts',
    numeral: 'VI',
    name: 'Traditional Arts and Crafts',
    subtitle: 'Made by Hand, Kept by Heart',
    footer: 'Indigo · Clay · Thread · Tile',
    cover: '/library-covers/traditional-arts-and-crafts.jpg',
    coverColor: '#5b4468',
    coverInk: '#463253',
    description:
      'Making, kept in families and guilds — mud walls painted with fingers, cloth and combs at the end of harvest, scrolls carried by travelling narrators, indigo pits still dug by hand in Kano, and glazed tiles chipped into geometry in Fès.',
    keeping:
      'Craft accounts are shared by workshops, guilds and cooperatives, and are kept with the making described step by step, so the knowledge stays usable by the next pair of hands.',
    storyIds: [
      'sohrai-khaprior',
      'pattachitra-raghurajpur',
      'madhubani-jitwarpur',
      'pichwai-nathdwara',
      'retablos-quinua',
      'teotitlan-weaving',
      'kofar-mata-indigo',
      'zellige-fes',
    ],
    featuredId: 'sohrai-khaprior',
  },
  {
    id: 'indigenous-knowledge',
    numeral: 'VII',
    name: 'Indigenous Knowledge',
    subtitle: 'Knowledge Held in Land & Tongue',
    footer: 'Seed · River · Herd · Sign',
    cover: '/library-covers/indigenous-knowledge.jpg',
    coverColor: '#4a5a3e',
    coverInk: '#3d4a30',
    description:
      'Knowledge systems held by peoples in their own languages — a vast memorised corpus of Ifá verses chanted at the moment of a question, Dongba pictographic manuscripts where the sign prompts the line, Ainu epics voiced by gods, joik owned rather than composed, and water rights decided by temple rite.',
    keeping:
      'These accounts are held under the terms their keepers set: some are recorded with the teller’s consent, some are held in trust with names withheld, and some stories are only told in their season. The library respects every one of those terms.',
    storyIds: [
      'ifa-divination-osogbo',
      'inuit-unikkaaqtuat-iqaluit',
      'ainu-yukar-shiraoi',
      'dongba-baisha',
      'sami-joik-karasjok',
      'bidos-karasjok',
      'subak-ubud',
    ],
    featuredId: 'inuit-unikkaaqtuat-iqaluit',
  },
];

const collectionCategories: Record<string, CategoryId> = {
  'folklore-archives': 'folklore',
  'traditional-stories': 'traditions',
  'historical-accounts': 'folklore',
  'regional-festivals': 'festivals',
  'oral-histories': 'oral',
  'traditional-arts-and-crafts': 'arts',
  'indigenous-knowledge': 'cuisine',
};

/** Records shelved in a collection, resolved in shelf order. */
export function collectionStories(collection: LibraryCollection): StoryRecord[] {
  if (!isUsingMockData()) {
    if (collection.id === 'historical-accounts') {
      return stories.filter(
        (story) =>
          story.backendCategory === 'historical-narratives' ||
          story.library?.zone === 'Historical Accounts',
      );
    }
    if (collection.id === 'folklore-archives') {
      return stories.filter(
        (story) =>
          story.category === 'folklore' &&
          story.backendCategory !== 'historical-narratives' &&
          story.library?.zone !== 'Historical Accounts',
      );
    }
    return stories.filter((story) => story.category === collectionCategories[collection.id]);
  }
  return collection.storyIds
    .map(getStory)
    .filter((s): s is StoryRecord => Boolean(s));
}

/** The collection a record is shelved in, if it is shelved at all. */
export function collectionOfStory(storyId: string): LibraryCollection | undefined {
  return collections.find((collection) => collectionStories(collection).some((story) => story.id === storyId));
}

/** Distinct countries represented in a collection. */
export function collectionCountryCount(collection: LibraryCollection): number {
  return new Set(collectionStories(collection).map((s) => s.country)).size;
}

// ---------------------------------------------------------------------------
// Reading list — the visitor's own saved books, kept on this device only.
// ---------------------------------------------------------------------------

const READING_LIST_KEY = 'roots-reading-list-v1';

/** Saved story ids, in the order they were saved. */
export function loadReadingList(): string[] {
  try {
    const raw = window.localStorage.getItem(READING_LIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
}

export function storeReadingList(ids: string[]): void {
  try {
    window.localStorage.setItem(READING_LIST_KEY, JSON.stringify(ids));
  } catch {
    /* storage unavailable — the list simply lives for this visit */
  }
}
