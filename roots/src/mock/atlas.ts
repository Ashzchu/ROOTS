/**
 * The ROOTS cultural inventory — the folklore records the atlas pins point at.
 *
 * NOTE ON PROVENANCE: this is a small seed dataset assembled for the atlas
 * prototype. The traditions named are real and publicly documented, and the
 * places are real settlements; the wording is editorial copy written for this
 * build, not a verbatim community submission. In production these records
 * should come from the contribution pipeline, attributed to their contributors.
 *
 * `country` and `state` are matched against the bundled Natural Earth boundary
 * data (`public/geo/states-50m.geojson`) to drive the world → country → state
 * → district → village drill-down. `district` and `village` are point records.
 */

import type { CategoryId } from '../map/categories';

/** Where a story's attribution permission stands. */
export type Attribution = 'permitted' | 'withheld';

/** A contributor or holding institution, with consent recorded. */
export interface Contributor {
  id: string;
  name: string;
  kind: 'contributor' | 'institution';
  place: string;
  /** How it was contributed — shown alongside the name when attribution is permitted. */
  credit: string;
  attribution: Attribution;
}

/** One telling of a story, as held by a particular place or school. */
export interface StoryVersion {
  /** e.g. "Birbhum telling" */
  label: string;
  /** Where that telling is current. */
  place: string;
  /** Language of this telling, which may differ from the record's. */
  language: string;
  /** What distinguishes this version. */
  note: string;
}

export interface StoryRecord {
  mapLabel?: string;
  locationPrecision?: 'exact' | 'district' | 'nearby' | 'city' | 'unmapped';
  sourceUrl?: string;
  library?: { zone: string; type: string; reference: string | null };
  automaticallyPublished?: boolean;
  backendCategory?: string;
  id: string;
  title: string;
  category: CategoryId;
  country: string;
  /** Must match the `name` property in the bundled admin-1 boundary data. */
  state: string;
  district: string;
  village: string;
  lat: number;
  lng: number;
  language: string;
  /** Short line shown under the title in the info panel. */
  summary: string;
  /** Two or three short paragraphs for the entry page. */
  entry: string[];
  /** Who the record is attributed to. */
  contributor: string;
  /**
   * Whether the contributors may be named publicly. When `withheld`, names are
   * never rendered anywhere — the UI shows a withheld note instead.
   */
  attribution: Attribution;
  /** Ids into `contributors`. */
  contributors: string[];
  /** Other tellings of the same story, held elsewhere or by another school. */
  versions: StoryVersion[];
  /** Ids of records this one is culturally related to. */
  related: string[];
}

/**
 * Contributors and holding institutions.
 *
 * `attribution: 'withheld'` means the people who shared the material asked not
 * to be named. Their names are deliberately absent from the data, not merely
 * hidden by the UI, so they cannot leak through a careless render.
 */
export const contributors: Contributor[] = [
  { id: 'anil-mahato', name: "Anil Mahato", kind: 'contributor', place: "Birbhum, West Bengal", credit: "Recorded with the singer's consent", attribution: 'permitted' },
  { id: 'helga-thorsdottir', name: "Helga Þórsdóttir", kind: 'contributor', place: "Reykjavík", credit: "Transcribed from a spoken telling", attribution: 'permitted' },
  { id: 'adeyemi-ola', name: "Adéyẹmí Ọlá", kind: 'contributor', place: "Osogbo, Osun", credit: "Contributed on behalf of the lineage", attribution: 'permitted' },
  { id: 'osun-grove-archive', name: "Osun Grove Archive", kind: 'institution', place: "Osogbo, Osun", credit: "Held in trust — contributors asked not to be named", attribution: 'withheld' },
  { id: 'rosa-quispe', name: "Rosa Quispe", kind: 'contributor', place: "Paucartambo, Cusco", credit: "Contributed from family recordings", attribution: 'permitted' },
  { id: 'nika-beridze', name: "Nika Beridze", kind: 'contributor', place: "Kutaisi, Imereti", credit: "Contributed with the choir's agreement", attribution: 'permitted' },
  { id: 'elena-tsiklauri', name: "Elena Tsiklauri", kind: 'contributor', place: "Kutaisi, Imereti", credit: "Contributed with the choir's agreement", attribution: 'permitted' },
  { id: 'imereti-archive', name: "Imereti Polyphony Archive", kind: 'institution', place: "Kutaisi, Imereti", credit: "Shared by the archive", attribution: 'permitted' },
  { id: 'qillaq-tunnuq', name: "Qillaq Tunnuq", kind: 'contributor', place: "Iqaluit, Nunavut", credit: "Contributed by the teller", attribution: 'permitted' },
  { id: 'elias-bekele', name: "Elias Bekele", kind: 'contributor', place: "Lalibela, Amhara", credit: "Contributed with the parish's consent", attribution: 'permitted' },
  { id: 'yuki-tanabe', name: "Yuki Tanabe", kind: 'contributor', place: "Kyoto", credit: "Transcribed from rehearsal recordings", attribution: 'permitted' },
  { id: 'gion-hokokai', name: "Gion Hoko-kai", kind: 'institution', place: "Kyoto", credit: "Shared by the float association", attribution: 'permitted' },
  { id: 'lourdes-tzintzun', name: "Lourdes Tzintzún", kind: 'contributor', place: "Santa Fe de la Laguna", credit: "Contributed by the cook", attribution: 'permitted' },
  { id: 'patzcuaro-centre', name: "Pátzcuaro Cultural Centre", kind: 'institution', place: "Pátzcuaro, Michoacán", credit: "Edited for public exhibition", attribution: 'permitted' },
  { id: 'jike-wulamo', name: "Jike Wulamo", kind: 'contributor', place: "Chuxiong, Yunnan", credit: "Contributed with the dancers' consent", attribution: 'permitted' },
  { id: 'darto-suryono', name: "Darto Suryono", kind: 'contributor', place: "Yogyakarta", credit: "Contributed by the puppeteer", attribution: 'permitted' },
  { id: 'yogya-arts-board', name: "Yogyakarta Arts Board", kind: 'institution', place: "Yogyakarta", credit: "Shared by the board", attribution: 'permitted' },
  { id: 'mehmet-yildiz', name: "Mehmet Yıldız", kind: 'contributor', place: "Konya", credit: "Contributed by the lodge", attribution: 'permitted' },
  { id: 'cosimo-greco', name: "Cosimo Greco", kind: 'contributor', place: "Galatina, Lecce", credit: "Contributed with the musicians' consent", attribution: 'permitted' },
  { id: 'salento-archive', name: "Salento Sound Archive", kind: 'institution', place: "Lecce", credit: "Edited for public exhibition", attribution: 'permitted' },
  { id: 'carmen-rivas', name: "Carmen Rivas", kind: 'contributor', place: "Triana, Seville", credit: "Contributed with the dancer's consent", attribution: 'permitted' },
  { id: 'triana-pena', name: "Triana Peña", kind: 'institution', place: "Seville", credit: "Shared by the peña", attribution: 'permitted' },
  { id: 'hue-conservatory', name: "Huế Conservatory", kind: 'institution', place: "Huế", credit: "Shared by the conservatory", attribution: 'permitted' },
  { id: 'ubud-subak-council', name: "Ubud Subak Council", kind: 'institution', place: "Ubud, Bali", credit: "Shared by the council", attribution: 'permitted' },
  { id: 'bahia-mestres', name: "Bahia Mestre Collective", kind: 'institution', place: "Santo Amaro, Bahia", credit: "Shared by the collective", attribution: 'permitted' },
  { id: 'hazaribagh-archive', name: "Hazaribagh Mural Archive", kind: 'institution', place: "Hazaribagh, Jharkhand", credit: "Edited for public exhibition", attribution: 'permitted' },
  { id: 'raghurajpur-guild', name: "Raghurajpur Artisans' Guild", kind: 'institution', place: "Raghurajpur, Odisha", credit: "Shared by the guild", attribution: 'permitted' },
  { id: 'mithila-archive', name: "Mithila Painting Archive", kind: 'institution', place: "Madhubani, Bihar", credit: "Shared by the archive", attribution: 'permitted' },
  { id: 'nikhil-sharma', name: "Nikhil Sharma", kind: 'contributor', place: "Nathdwara, Rajasthan", credit: "Contributed with the painter's consent", attribution: 'permitted' },
  { id: 'nathdwara-trust', name: "Nathdwara Temple Trust", kind: 'institution', place: "Nathdwara, Rajasthan", credit: "Shared by the temple trust", attribution: 'permitted' },
  { id: 'ayacucho-workshop', name: "Ayacucho Retablo Workshop", kind: 'institution', place: "Quinua, Ayacucho", credit: "Shared by the workshop", attribution: 'permitted' },
  { id: 'mateo-lopez', name: "Mateo López", kind: 'contributor', place: "Teotitlán del Valle, Oaxaca", credit: "Contributed by the weaver", attribution: 'permitted' },
  { id: 'kano-dye-guild', name: "Kano Dye-Pit Guild", kind: 'institution', place: "Kano", credit: "Shared by the guild", attribution: 'permitted' },
  { id: 'fes-zellige', name: "Fès Zellige Cooperative", kind: 'institution', place: "Fès", credit: "Shared by the cooperative", attribution: 'permitted' },
  { id: 'kerala-akademi', name: "Kerala Folklore Akademi", kind: 'institution', place: "Cheruthuruthy, Kerala", credit: "Edited for public exhibition", attribution: 'permitted' },
  { id: 'puebla-cocina', name: "Puebla Cocina Colectiva", kind: 'institution', place: "Puebla", credit: "Shared by the collective", attribution: 'permitted' },
  { id: 'julio-campos', name: "Julio Campos", kind: 'contributor', place: "Lima", credit: "Contributed by the cook", attribution: 'permitted' },
  { id: 'sari-deluca', name: "Sari De Luca", kind: 'contributor', place: "Bari", credit: "Contributed by the cook", attribution: 'permitted' },
  { id: 'bari-pasta-archive', name: "Bari Pasta Archive", kind: 'institution', place: "Bari", credit: "Shared by the archive", attribution: 'permitted' },
  { id: 'istanbul-coffee', name: "Istanbul Coffee House Registry", kind: 'institution', place: "Istanbul", credit: "Shared by the registry", attribution: 'permitted' },
  { id: 'kenji-morita', name: "Kenji Morita", kind: 'contributor', place: "Kyoto", credit: "Contributed by the temple cook", attribution: 'permitted' },
  { id: 'kyoto-shojin', name: "Kyoto Shojin Ryori Association", kind: 'institution', place: "Kyoto", credit: "Shared by the association", attribution: 'permitted' },
  { id: 'marit-bongo', name: "Marit Bongo", kind: 'contributor', place: "Karasjok, Finnmark", credit: "Contributed by the singer", attribution: 'permitted' },
  { id: 'sami-duodji', name: "Sámi Duodji Centre", kind: 'institution', place: "Karasjok, Finnmark", credit: "Shared by the centre", attribution: 'permitted' },
  { id: 'shiraoi-museum', name: "Shiraoi Ainu Museum", kind: 'institution', place: "Shiraoi, Hokkaidō", credit: "Shared by the museum", attribution: 'permitted' },
  { id: 'lijiang-dongba', name: "Lijiang Dongba Institute", kind: 'institution', place: "Baisha, Yunnan", credit: "Shared by the institute", attribution: 'permitted' },
  { id: 'sinakara-archive', name: "Sinakara Pilgrimage Archive", kind: 'institution', place: "Ocongate, Cusco", credit: "Held in trust — contributors asked not to be named", attribution: 'withheld' },
  { id: 'mairtin-ohalloran', name: "Máirtín Ó hAllúráin", kind: 'contributor', place: "An Cheathrú Rua", credit: "Contributed with the singer's consent", attribution: 'permitted' },
];

export const stories: StoryRecord[] = [
  /* ------------------------------------------------------------------ */
  /* Folklore                                                            */
  /* ------------------------------------------------------------------ */
  {
    id: 'baul-songs-birbhum',
    title: 'Songs of the Wandering Bauls',
    category: 'folklore',
    country: 'India',
    state: 'West Bengal',
    district: 'Birbhum',
    village: 'Sonajhuri, Bolpur',
    lat: 23.6691,
    lng: 87.6847,
    language: 'Bengali',
    summary: 'Itinerant minstrels whose songs argue that the sacred is found in the body, not the temple.',
    entry: [
      'Bauls travel from village to village with a one-stringed ektara and a drum, singing songs that treat the human body as the site where the divine can be met. The lyrics are deliberately riddling, full of paradox and coded imagery.',
      'The songs are rarely written down; they are learned by ear and reworked in performance, so each singer carries a slightly different version. The Sonajhuri woods near Bolpur have become a regular gathering place for singers.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['anil-mahato'],
    versions: [
      { label: "Birbhum telling", place: "Birbhum", language: "Bengali", note: "Sung at the Sonajhuri gatherings, where a single ektara carries the line and the singer breaks off mid-verse to talk." },
      { label: "Kushtia variant", place: "Kushtia", language: "Bengali", note: "The same song-shapes recorded across the border, with a slower metre and different closing couplets." },
    ],
    related: ['sean-nos-carraroe', 'georgian-polyphony-kutaisi'],
  },
  {
    id: 'icelandic-sagas-reykjavik',
    title: 'The Sagas of the Settlers',
    category: 'folklore',
    country: 'Iceland',
    state: 'Höfuðborgarsvæði',
    district: 'Reykjavík',
    village: 'Reykjavík',
    lat: 64.1466,
    lng: -21.9426,
    language: 'Icelandic',
    summary: 'Prose narratives of feuds, voyages and law-keeping, copied by hand across centuries.',
    entry: [
      'The Íslendingasögur are prose narratives set in the settlement era, following families across generations as they farm, trade, feud and argue their cases at the thing. They read like history and behave like literature.',
      'Written down centuries after the events they describe, the sagas survive in manuscripts copied by hand. Their genealogies and land claims are still used locally as a shared map of who belongs where.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['helga-thorsdottir'],
    versions: [
      { label: "Vellum text", place: "Reykjavík", language: "Icelandic", note: "The written redaction in its manuscript form, with genealogies intact and the endings resolved." },
      { label: "Spoken telling", place: "Reykjavík", language: "Icelandic", note: "A shortened version told aloud, where the genealogies are cut and the feuds carry the whole story." },
    ],
    related: ['sean-nos-carraroe', 'ainu-yukar-shiraoi'],
  },
  {
    id: 'ifa-divination-osogbo',
    title: 'Ifá Divination Verses',
    category: 'folklore',
    country: 'Nigeria',
    state: 'Osun',
    district: 'Osogbo',
    village: 'Osogbo',
    lat: 7.7716,
    lng: 4.5589,
    language: 'Yoruba',
    summary: 'A vast memorised corpus of verses, each named and chanted by diviners at the moment of a question.',
    entry: [
      'Ifá is a body of thousands of verses, each attached to one of 256 patterns. A babalawo casts the divining chain or palm nuts, reads the pattern that falls, and chants the verses that belong to it.',
      'The corpus is not fixed — a verse may have several tellings, and the one chosen depends on the question asked. Apprentices learn it by repetition over years, and the verses carry their own lineages of teachers.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['adeyemi-ola'],
    versions: [
      { label: "Osogbo lineage corpus", place: "Osogbo", language: "Yoruba", note: "The verses held by one divining lineage, chanted in the order that lineage preserves." },
      { label: "Ọ̀yọ́ variant", place: "Oyo", language: "Yoruba", note: "The same pattern-name with different verses attached — a reminder that the corpus varies by school, not by book." },
    ],
    related: ['osun-osogbo-festival'],
  },
  {
    id: 'atuq-quechua-tales',
    title: 'The Tales of Atuq the Fox',
    category: 'folklore',
    country: 'Peru',
    state: 'Cusco',
    district: 'Paucartambo',
    village: 'Paucartambo',
    lat: -13.3189,
    lng: -71.5947,
    language: 'Quechua',
    summary: 'Trickster stories where the fox is punished for cunning, told at the turn of the agricultural year.',
    entry: [
      'The Atuq tales follow a fox who schemes to steal food or livestock and is caught out by his own cleverness. The stories are told aloud in Quechua, often to children, and carry a blunt moral about greed.',
      'Different tellings give Atuq different comeuppances, and some endings are sung rather than spoken. The stories are tied to the calendar and to specific fields, so where a tale is told is part of what it means.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['rosa-quispe'],
    versions: [
      { label: "Paucartambo telling", place: "Paucartambo", language: "Quechua", note: "The fox-tales told in the high villages, where Atuq is defeated and the ending is moral." },
      { label: "Town variant", place: "Cusco", language: "Quechua / Spanish", note: "A bilingual telling that mixes Spanish asides into the Quechua narration." },
    ],
    related: ['qoyllur-riti-ocongate'],
  },
  {
    id: 'amirani-epic-kutaisi',
    title: 'The Chain of Amirani',
    category: 'folklore',
    country: 'Georgia',
    state: 'Imereti',
    district: 'Kutaisi',
    village: 'Kutaisi',
    lat: 42.2679,
    lng: 42.6946,
    language: 'Georgian',
    summary: 'An epic of a hero bound in chains for stealing fire, told in verse across the Caucasus.',
    entry: [
      'Amirani is a culture hero who challenges the gods, is bound in a cave, and is fated to break free before the end of the world. Georgian versions share material with the Greek Prometheus, but develop it in their own way.',
      'The epic exists in many regional variants and is sung with polyphonic accompaniment. Versions differ in the number of chains, who breaks them, and whether the hero is finally released.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['nika-beridze'],
    versions: [
      { label: "Imereti version", place: "Kutaisi", language: "Georgian", note: "The version sung in the west, with the hero's binding and the mountain episodes in their fuller form." },
      { label: "Svaneti variant", place: "Mestia", language: "Svan", note: "A shorter, older-sounding telling in Svan, with different names for the same figures." },
    ],
    related: ['georgian-polyphony-kutaisi'],
  },
  {
    id: 'inuit-unikkaaqtuat-iqaluit',
    title: 'Unikkaaqtuat — Stories for the Long Night',
    category: 'folklore',
    country: 'Canada',
    state: 'Nunavut',
    district: 'Qikiqtaaluk',
    village: 'Iqaluit',
    lat: 63.7467,
    lng: -68.517,
    language: 'Inuktitut',
    summary: 'Winter stories of animals who speak, told under an obligation — and withheld when the season is wrong.',
    entry: [
      'Unikkaaqtuat are told during the dark months, and by custom are not told in summer. Many feature animals who behave as people, and humans who misbehave and are taught a lesson by them.',
      'Some stories carry rules about behaviour rather than morals about right and wrong: how to travel, how to share, what to avoid. The telling is a social occasion with its own conventions about who may listen.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['qillaq-tunnuq'],
    versions: [
      { label: "Iqaluit telling", place: "Iqaluit", language: "Inuktitut", note: "The long stories told indoors in winter, usually with the ending withheld until the listener guesses." },
      { label: "Kivalliq variant", place: "Rankin Inlet", language: "Inuktitut", note: "A regional telling in which the same story is used to teach a different lesson." },
    ],
    related: ['katajjaq-iqaluit'],
  },

  /* ------------------------------------------------------------------ */
  /* Festivals                                                           */
  /* ------------------------------------------------------------------ */
  {
    id: 'osun-osogbo-festival',
    title: 'Osun-Osogbo Sacred Grove Festival',
    category: 'festivals',
    country: 'Nigeria',
    state: 'Osun',
    district: 'Osogbo',
    village: 'Osun-Osogbo Grove',
    lat: 7.7511,
    lng: 4.5442,
    language: 'Yoruba',
    summary: 'An annual procession to the river to renew a pact with the goddess of the Osun river.',
    entry: [
      'Each year the rites move from the town to the sacred grove and down to the river, where prayers and offerings are made for the year ahead. The grove itself is a protected forest of shrines and sculptures.',
      'The festival draws devotees and visitors from outside the town, which has changed its scale without changing its sequence. Observers keep the order of the rites fixed even as the crowd grows.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['osun-grove-archive', 'adeyemi-ola'],
    versions: [
      { label: "Grove procession", place: "Osogbo", language: "Yoruba", note: "The August rite as performed at the Osun-Osogbo Grove, ending at the river." },
      { label: "Diaspora celebration", place: "Salvador", language: "Yoruba / Portuguese", note: "The same festival kept abroad, shorter and adapted to a different calendar." },
    ],
    related: ['ifa-divination-osogbo'],
  },
  {
    id: 'timkat-lalibela',
    title: 'Timkat — The Feast of Epiphany',
    category: 'festivals',
    country: 'Ethiopia',
    state: 'Amhara',
    district: 'Lasta',
    village: 'Lalibela',
    lat: 12.0317,
    lng: 39.0413,
    language: 'Amharic',
    summary: 'Tabots are carried in procession to water, blessed, and returned amid drums and singing.',
    entry: [
      'Timkat commemorates the baptism of Jesus. Replica tablets — tabots — are carried wrapped from the church to a pool of water, which is blessed at dawn and shared with the crowd.',
      'At Lalibela the procession moves between the rock-hewn churches. The drums, the canon of the chants, and the direction of the circuit vary between parishes.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['elias-bekele'],
    versions: [
      { label: "Lalibela", place: "Lalibela", language: "Amharic", note: "The Epiphany procession in the rock-cut churches, where the tabot is carried out and back." },
      { label: "Gondar variant", place: "Gondar", language: "Amharic", note: "The same feast in the pool of Fasilides, with the blessing of the water as its centre." },
    ],
    related: ['torch-festival-yunnan', 'noche-de-muertos-patzcuaro'],
  },
  {
    id: 'qoyllur-riti-ocongate',
    title: "Qoyllur Rit'i — The Snow Star Pilgrimage",
    category: 'festivals',
    country: 'Peru',
    state: 'Cusco',
    district: 'Ocongate',
    village: 'Sinakara',
    lat: -13.5422,
    lng: -71.3222,
    language: 'Quechua',
    summary: 'Pilgrims from many hamlets climb to a glacier, each company carrying its own dance and standard.',
    entry: [
      "Pilgrims walk overnight to the sanctuary at Sinakara below the glacier. Ukuku figures in animal skins guard the route, and each village's dance company arrives with its own costumes and banner.",
      "The rite has absorbed Catholic elements without losing its earlier form: the pilgrimage to the mountain remains the centre of it. Melting ice has forced the traditional dawn vigil on the glacier itself to change.",
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['sinakara-archive', 'rosa-quispe'],
    versions: [
      { label: "Sinakara sanctuary", place: "Ocongate", language: "Quechua", note: "The pilgrimage as walked from the hamlets, each company arriving with its own dance and standard." },
      { label: "Paucartambo company", place: "Paucartambo", language: "Quechua / Spanish", note: "One company's telling of the rite, with the ukuku figures and their own route." },
    ],
    related: ['atuq-quechua-tales'],
  },
  {
    id: 'gion-matsuri-kyoto',
    title: 'Gion Matsuri',
    category: 'festivals',
    country: 'Japan',
    state: 'Kyōto',
    district: 'Kyoto',
    village: 'Gion',
    lat: 35.0036,
    lng: 135.7753,
    language: 'Japanese',
    summary: 'A month of rites centred on a plague-turning float procession drawn by hand.',
    entry: [
      'Gion Matsuri began as a ritual to turn away pestilence and still opens with a purification at the shrine. The great floats are assembled without nails and pulled through the streets by teams of residents.',
      'Each neighbourhood maintains a float, a set of tapestries and a guild of carpenters, so the festival is carried by a structure of local households. Some rites are kept from public view.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['yuki-tanabe', 'gion-hokokai'],
    versions: [
      { label: "Gion district", place: "Kyoto", language: "Japanese", note: "The float procession and the yamaboko music kept by the Gion neighbourhoods." },
      { label: "Neighbourhood variant", place: "Kyoto", language: "Japanese", note: "Each chō keeps its own float and its own chant, so the festival is many local versions at once." },
    ],
    related: ['shojin-ryori-kyoto'],
  },
  {
    id: 'noche-de-muertos-patzcuaro',
    title: 'Noche de Muertos',
    category: 'festivals',
    country: 'Mexico',
    state: 'Michoacán',
    district: 'Pátzcuaro',
    village: 'Santa Fe de la Laguna',
    lat: 19.6461,
    lng: -101.5471,
    language: 'Purépecha',
    summary: 'Families keep vigil in the cemetery with candles, marigolds and a place set for those who have died.',
    entry: [
      'On the night of 1 November families hold vigil at graves, laying marigold petals in paths to guide the dead home and sharing food that the departed liked. The observance mixes Purépecha and Catholic practice.',
      'On the lake, launches carry the procession between communities. Island and shore villages differ in detail — some keep the whole night, some return at dawn.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['lourdes-tzintzun', 'patzcuaro-centre'],
    versions: [
      { label: "Lake villages", place: "Pátzcuaro", language: "Purépecha", note: "The all-night vigil at the graves in the lake villages, with copal and marigold." },
      { label: "Town celebration", place: "Pátzcuaro", language: "Spanish", note: "The town version, with altars in the plaza and the same dishes served to visitors." },
    ],
    related: ['mole-poblano-puebla', 'teotitlan-weaving', 'timkat-lalibela'],
  },
  {
    id: 'torch-festival-yunnan',
    title: 'The Torch Festival',
    category: 'festivals',
    country: 'China',
    state: 'Yunnan',
    district: 'Chuxiong',
    village: 'Chuxiong',
    lat: 25.0418,
    lng: 101.546,
    language: 'Nuosu (Yi)',
    summary: 'Villages light torches through the fields and around the cattle to burn off pests and turn ill luck.',
    entry: [
      'On the night of the festival villagers light pine torches, walk them through the fields, and pass them around livestock. Pine resin thrown onto the flames sends up sparks.',
      'Wrestling and horse racing are held by day; singing and torch parades by night. Yi communities in Yunnan, Sichuan and Guizhou each keep their own account of why the festival began.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['jike-wulamo'],
    versions: [
      { label: "Chuxiong", place: "Chuxiong", language: "Nuosu (Yi)", note: "The torch procession and the circle dances that follow it, held around the sixth lunar month." },
      { label: "Liangshan variant", place: "Liangshan", language: "Nuosu (Yi)", note: "The same fire rite with a different origin story attached and a longer dance cycle." },
    ],
    related: ['timkat-lalibela'],
  },

  /* ------------------------------------------------------------------ */
  /* Traditions                                                          */
  /* ------------------------------------------------------------------ */
  {
    id: 'wayang-kulit-yogyakarta',
    title: 'Wayang Kulit — Shadow Puppetry',
    category: 'traditions',
    country: 'Indonesia',
    state: 'Yogyakarta',
    district: 'Yogyakarta',
    village: 'Yogyakarta',
    lat: -7.7956,
    lng: 110.3695,
    language: 'Javanese',
    summary: 'An all-night performance where a single puppeteer voices every character against a screen of light.',
    entry: [
      'The dalang sits behind a stretched screen, moves flat leather puppets against a lamp, and narrates, sings and voices every part through the performance, which runs from dusk until dawn.',
      'The stories come from the Hindu epics but are understood locally, with ancestral spirits and clowns who comment on present politics. Repertoire and interpretation differ between the courtly Yogyakarta and Surakarta styles.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['darto-suryono', 'yogya-arts-board'],
    versions: [
      { label: "Yogyakarta court style", place: "Yogyakarta", language: "Javanese", note: "The court-derived style with the slow, very precise shadow-play and the full lakon cycle." },
      { label: "Surakarta variant", place: "Surakarta", language: "Javanese", note: "The neighbouring court's style, faster in tempo and with its own puppet proportions." },
    ],
    related: ['gudeg-yogyakarta', 'subak-ubud', 'nha-nhac-hue'],
  },
  {
    id: 'sema-konya',
    title: 'The Whirling Ceremony',
    category: 'traditions',
    country: 'Turkey',
    state: 'Konya',
    district: 'Konya',
    village: 'Konya',
    lat: 37.8746,
    lng: 32.4932,
    language: 'Turkish',
    summary: 'A structured ceremony of rotating dervishes, with a fixed sequence of music and greeting.',
    entry: [
      'The sema is a ceremony rather than a show: after a period of chanting, dervishes enter the floor barefoot, one hand raised and one lowered, and turn together while the musicians hold the pattern.',
      'Its sequence is tightly specified — the number of rotations, the timing of the greetings — and it changes little from week to week. Audience presence is incidental to its purpose.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['mehmet-yildiz'],
    versions: [
      { label: "Konya ceremony", place: "Konya", language: "Turkish", note: "The Mevlevi semâ as performed at the centre, with the four-selâm cycle." },
      { label: "Other lodge variant", place: "Aleppo", language: "Arabic", note: "The same whirling rite as kept by another lodge, shorter and with a different ney accompaniment." },
    ],
    related: ['georgian-polyphony-kutaisi', 'turkish-coffee-istanbul'],
  },
  {
    id: 'pizzica-galatina',
    title: 'La Pizzica and the Tarantata',
    category: 'traditions',
    country: 'Italy',
    state: 'Lecce',
    district: 'Salento',
    village: 'Galatina',
    lat: 40.1737,
    lng: 18.1719,
    language: 'Salentine Italian',
    summary: 'A fast, insistent dance once performed to ease a bite thought to have come from a tarantula.',
    entry: [
      'The pizzica was historically performed in a home ritual for a woman believed to have been bitten by a spider: the music would be played until she danced, and the dance released the distress.',
      'The frame drum and violin drive a rhythm that accelerates. Outside the ritual, the same tune is now danced socially across the Salento, where the older context is still discussed.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['cosimo-greco', 'salento-archive'],
    versions: [
      { label: "Galatina", place: "Galatina", language: "Salentine Italian", note: "The tarantata form danced at the chapel of San Paolo, tied to the old rite of the bite." },
      { label: "Pizzica di strada", place: "Lecce", language: "Salentine Italian", note: "The secular street form, danced in pairs to tamburello and violin." },
    ],
    related: ['flamenco-triana', 'capoeira-santo-amaro', 'orecchiette-bari'],
  },
  {
    id: 'flamenco-triana',
    title: 'Flamenco in the Patios',
    category: 'traditions',
    country: 'Spain',
    state: 'Sevilla',
    district: 'Sevilla',
    village: 'Triana',
    lat: 37.3826,
    lng: -6.0042,
    language: 'Andalusian Spanish',
    summary: 'Song, guitar and dance begun in family courtyards, where the compás is held collectively.',
    entry: [
      'Flamenco sets out from the table rather than the stage. The circle keeps the rhythm with palms and knuckles, and the dancer answers the singer rather than following a fixed routine.',
      'Cantes differ by family, region and subject — the lamento, the fandango, the siguiriya — and the same letra is carried differently by different singers. Triana has long been one of the neighbourhoods where this is practised.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['carmen-rivas', 'triana-pena'],
    versions: [
      { label: "Triana", place: "Seville", language: "Andalusian Spanish", note: "The Seville form, with the cante coming before the dance." },
      { label: "Jerez variant", place: "Jerez", language: "Andalusian Spanish", note: "The Jerez style, harder in the compás and with a different bulerías close." },
    ],
    related: ['capoeira-santo-amaro', 'pizzica-galatina'],
  },
  {
    id: 'nha-nhac-hue',
    title: 'Nhã nhạc — Court Music of Huế',
    category: 'traditions',
    country: 'Vietnam',
    state: 'Thừa Thiên - Huế',
    district: 'Huế',
    village: 'Huế',
    lat: 16.4637,
    lng: 107.5909,
    language: 'Vietnamese',
    summary: 'A repertoire of courtly ritual music, kept in families after the court that used it ended.',
    entry: [
      'Nhã nhạc was performed at the Nguyễn court for banquets and anniversaries. It is slow and formal, with a fixed set of pieces and an ensemble that blends drums, gongs, stringed instruments and winds.',
      "After the court dissolved, the repertoire survived in the hands of musicians' families in Huế, who taught it by direct transmission. Different lineages preserve slightly different versions of the same piece.",
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['hue-conservatory'],
    versions: [
      { label: "Huế court form", place: "Huế", language: "Vietnamese", note: "The court chamber music, slow and ornamented, with the đàn tranh leading." },
      { label: "Northern variant", place: "Hanoi", language: "Vietnamese", note: "A different regional school of the same ensemble, less ornamented and more measured." },
    ],
    related: ['wayang-kulit-yogyakarta', 'georgian-polyphony-kutaisi'],
  },
  {
    id: 'subak-ubud',
    title: 'Subak — The Water Temples',
    category: 'traditions',
    country: 'Indonesia',
    state: 'Bali',
    district: 'Gianyar',
    village: 'Ubud',
    lat: -8.5069,
    lng: 115.2625,
    language: 'Balinese',
    summary: 'Irrigation organised through temples, where water rights are decided by a communal association.',
    entry: [
      'Subak is an association of farmers sharing one water source, together with the temple at which the distribution is agreed. Water is allocated by rotation, and the schedule is negotiated rather than bought.',
      'The system depends on the temple as the place where disputes are settled. Urban and tourist development in the south has reduced the farmland the subak regulates, and its maintenance is now a live question.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['ubud-subak-council'],
    versions: [
      { label: "Ubud", place: "Ubud", language: "Balinese", note: "The irrigation society as kept in Ubud, where the temple calendar sets every water decision." },
      { label: "Tabanan variant", place: "Tabanan", language: "Balinese", note: "The same subak structure further west, with a different crop calendar." },
    ],
    related: ['wayang-kulit-yogyakarta'],
  },
  {
    id: 'capoeira-santo-amaro',
    title: 'Capoeira Roda',
    category: 'traditions',
    country: 'Brazil',
    state: 'Bahia',
    district: 'Recôncavo',
    village: 'Santo Amaro',
    lat: -12.5467,
    lng: -38.7139,
    language: 'Portuguese',
    summary: 'A circle of clapping and berimbau where two players spar, and the song sets the pace.',
    entry: [
      'The roda forms around a circle of onlookers who clap and sing while the berimbau leads. Two players enter, and the movement between them is timed to the song rather than to a referee.',
      'The Recôncavo is one of the places where the practice was carried continuously. Different lineages emphasise different rhythms, instruments and forms of greeting.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['bahia-mestres'],
    versions: [
      { label: "Santo Amaro", place: "Santo Amaro", language: "Portuguese", note: "The Recôncavo form, played slower and closer to the ground, with the berimbau low." },
      { label: "Salvador variant", place: "Salvador", language: "Portuguese", note: "The urban form that grew in the city, faster and with more acrobatics." },
    ],
    related: ['flamenco-triana', 'pizzica-galatina'],
  },

  /* ------------------------------------------------------------------ */
  /* Arts and Crafts                                                     */
  /* ------------------------------------------------------------------ */
  {
    id: 'sohrai-khaprior',
    title: 'Sohrai Wall Painting',
    category: 'arts',
    country: 'India',
    state: 'Jharkhand',
    district: 'Hazaribagh',
    village: 'Khaprior',
    lat: 23.9924,
    lng: 85.3618,
    language: 'Kurukh / Khortha',
    summary: 'Mud walls painted with fingers, cloth and combs at the end of the harvest.',
    entry: [
      'Sohrai paintings are made on mud walls before the harvest festival. Women paint with natural pigments, using fingers, straw and pieces of cloth to draw animals, birds and plants.',
      'The motifs are learned by doing rather than from pattern books, and each home is different. A related winter festival, Khovar, uses incised lines on the same walls.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['hazaribagh-archive'],
    versions: [
      { label: "Khaprior", place: "Khaprior", language: "Kurukh / Khortha", note: "The wall-painting of the village, done for the Sohrai cattle festival in earth colours." },
      { label: "Hazaribagh variant", place: "Hazaribagh", language: "Khortha", note: "The neighbouring style, with a different palette and different animal forms." },
    ],
    related: ['madhubani-jitwarpur'],
  },
  {
    id: 'pattachitra-raghurajpur',
    title: 'Pattachitra Scroll Painting',
    category: 'arts',
    country: 'India',
    state: 'Odisha',
    district: 'Puri',
    village: 'Raghurajpur',
    lat: 19.8822,
    lng: 85.8238,
    language: 'Odia',
    summary: 'Cloth-backed scrolls painted in a fixed line and colour, once carried by travelling narrators.',
    entry: [
      'Pattachitra is painted on treated cloth, with the outline drawn first and the colours filled in flat. The palette is tightly limited and the borders are patterned.',
      'The village of Raghurajpur works in the idiom, and painters share a repertoire of subjects drawn from the epics. Scrolls were historically travelled with singers who narrated the panels aloud.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['raghurajpur-guild'],
    versions: [
      { label: "Raghurajpur", place: "Raghurajpur", language: "Odia", note: "The scroll-painting of the village, where the outline is drawn first and the colour laid flat." },
      { label: "Puri variant", place: "Puri", language: "Odia", note: "The temple-town style, with a tighter border and a different set of subjects." },
    ],
    related: ['madhubani-jitwarpur', 'pichwai-nathdwara'],
  },
  {
    id: 'madhubani-jitwarpur',
    title: 'Madhubani Painting',
    category: 'arts',
    country: 'India',
    state: 'Bihar',
    district: 'Madhubani',
    village: 'Jitwarpur',
    lat: 26.3531,
    lng: 86.0712,
    language: 'Maithili',
    summary: 'Fine-lined wall and paper painting where every gap is filled and no line is corrected.',
    entry: [
      'Madhubani painting began on freshly plastered walls and floors, made by women for weddings and festivals. The line is drawn without correction and the space is filled with pattern.',
      'Painting moved to paper in the 1960s, which allowed it to be sold outside the household. Distinct styles within the region differ in density, colour and subject.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['mithila-archive'],
    versions: [
      { label: "Jitwarpur", place: "Jitwarpur", language: "Maithili", note: "The painting as done in Jitwarpur, with the double-line border and the fish-and-bamboo base." },
      { label: "Other village variant", place: "Madhubani", language: "Maithili", note: "A neighbouring village's style, denser in fill and with more Sanskrit text worked in." },
    ],
    related: ['sohrai-khaprior', 'pattachitra-raghurajpur', 'pichwai-nathdwara'],
  },
  {
    id: 'pichwai-nathdwara',
    title: 'Pichwai Temple Hangings',
    category: 'arts',
    country: 'India',
    state: 'Rajasthan',
    district: 'Rajsamand',
    village: 'Nathdwara',
    lat: 24.9287,
    lng: 73.8243,
    language: 'Hindi / Mewari',
    summary: 'Large painted cloths hung behind the shrine, changed with the season and the rite.',
    entry: [
      'Pichwai are painted cloths hung behind the image in the temple at Nathdwara. The composition changes with the liturgical calendar, so a scene of a summer rite is not shown in winter.',
      'They are painted in a strict vocabulary of colour and figure, on cotton, with gold and silver used sparingly. Workshops around the town have continued the practice for generations.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['nikhil-sharma', 'nathdwara-trust'],
    versions: [
      { label: "Nathdwara temple", place: "Nathdwara", language: "Hindi / Mewari", note: "The cloth hanging made for the shrine, changed with the season of the deity." },
      { label: "Workshop variant", place: "Nathdwara", language: "Mewari", note: "The slightly freer workshop version painted for household use, outside the temple cycle." },
    ],
    related: ['pattachitra-raghurajpur', 'madhubani-jitwarpur'],
  },
  {
    id: 'retablos-quinua',
    title: 'Retablos — Portable Altarpieces',
    category: 'arts',
    country: 'Peru',
    state: 'Ayacucho',
    district: 'Huamanga',
    village: 'Quinua',
    lat: -13.0527,
    lng: -74.1413,
    language: 'Spanish / Quechua',
    summary: 'Two-sided boxes with painted doors, holding figures and scenes that can be carried and shown.',
    entry: [
      'A retablo is a hinged wooden box with painted doors. Inside, small figures modelled from a paste of potato and gypsum are arranged in scenes: a procession, a market, a village feast.',
      'The form began as a portable devotional object and later carried narrative scenes from daily life. Ayacucho workshops were hit hard by the conflict of the 1980s, and the craft has been slowly rebuilt.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['ayacucho-workshop'],
    versions: [
      { label: "Quinua", place: "Quinua", language: "Spanish / Quechua", note: "The plaster-saint and retablo boxes made in the village, carried house to house." },
      { label: "Ayacucho variant", place: "Ayacucho", language: "Spanish", note: "The city workshop version, larger in scale and with more figures." },
    ],
    related: ['teotitlan-weaving'],
  },
  {
    id: 'teotitlan-weaving',
    title: 'Zapotec Rug Weaving',
    category: 'arts',
    country: 'Mexico',
    state: 'Oaxaca',
    district: 'Tlacolula',
    village: 'Teotitlán del Valle',
    lat: 17.0307,
    lng: -96.5157,
    language: 'Zapotec / Spanish',
    summary: 'Treadle-loom weaving with dyes drawn from cochineal, indigo and local plants.',
    entry: [
      'Weavers in Teotitlán work on upright treadle looms, mapping a design onto the warp by counting threads rather than following a printed graph. The motifs include the stepped-fret patterns used in the nearby ruins.',
      'Yarn is dyed with cochineal, indigo, marigold and walnut, among others. Synthetic dyes are cheaper and faster, so which dye a family uses is often a matter of explicit choice.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['mateo-lopez'],
    versions: [
      { label: "Teotitlán", place: "Teotitlán del Valle", language: "Zapotec / Spanish", note: "The rug weaving of the town, with the natural-dye recipes kept by particular families." },
      { label: "Village variant", place: "Teotitlán del Valle", language: "Zapotec", note: "A second house style, with the diamond and lightning motifs worked differently." },
    ],
    related: ['retablos-quinua', 'noche-de-muertos-patzcuaro'],
  },
  {
    id: 'kofar-mata-indigo',
    title: 'The Kofar Mata Dye Pits',
    category: 'arts',
    country: 'Nigeria',
    state: 'Kano',
    district: 'Kano',
    village: 'Kofar Mata',
    lat: 12.0022,
    lng: 8.5167,
    language: 'Hausa',
    summary: 'Hand-dug dye pits still worked for indigo cloth, a craft kept in families.',
    entry: [
      'The pits at Kofar Mata are cut into the ground and lined with clay. Cloth is dipped repeatedly in an indigo vat, and the depth of colour comes from the number of dips and the time left between them.',
      'Dyeing is passed down within families, and the pits are worked much as they were a century ago. The cloth is beaten afterwards to give it a sheen.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['kano-dye-guild'],
    versions: [
      { label: "Kofar Mata", place: "Kano", language: "Hausa", note: "The dye pits in use, with the indigo worked in the pit for days." },
      { label: "Workshop variant", place: "Kano", language: "Hausa", note: "A smaller workshop variant using a different resist for the same motifs." },
    ],
    related: ['zellige-fes'],
  },
  {
    id: 'zellige-fes',
    title: 'Zellige Tile Cutting',
    category: 'arts',
    country: 'Morocco',
    state: 'Fès - Boulemane',
    district: 'Fès',
    village: 'Fès',
    lat: 34.0331,
    lng: -5.0003,
    language: 'Darija',
    summary: 'Glazed tiles chipped by hand into geometric pieces and set face-down in a pattern.',
    entry: [
      'Zellige is made by glazing a tile, scoring it, and breaking it by hand with a hammer to a shape. The pieces are then laid face-down into wet plaster, following a geometric scheme.',
      'Because every piece is chipped individually, no two panels are identical. A cutter learns to read the pattern by eye, and the skill takes years.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['fes-zellige'],
    versions: [
      { label: "Fès", place: "Fès", language: "Darija", note: "The mosaic cutting of Fès, where each tile is chipped by hand from a glazed slab." },
      { label: "Meknès variant", place: "Meknès", language: "Darija", note: "The neighbouring centre's variant, with a different repertoire of geometric stars." },
    ],
    related: ['kofar-mata-indigo'],
  },

  /* ------------------------------------------------------------------ */
  /* Cuisine                                                             */
  /* ------------------------------------------------------------------ */
  {
    id: 'onam-sadya-cheruthuruthy',
    title: 'The Onam Sadya',
    category: 'cuisine',
    country: 'India',
    state: 'Kerala',
    district: 'Thrissur',
    village: 'Cheruthuruthy',
    lat: 10.7522,
    lng: 76.2762,
    language: 'Malayalam',
    summary: 'A long sequence of dishes served on a banana leaf, eaten with the hand, in a fixed order.',
    entry: [
      'The sadya is served on a banana leaf laid on the floor or a low stool. A set order governs what is served and when: pickles, then curries, then a thickened stew, then rice with rasam, then payasam.',
      'Variations run by household and region — how many side dishes, whether the sambar comes with or after the rice. The order is the point of the meal as much as any single dish.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['kerala-akademi'],
    versions: [
      { label: "Cheruthuruthy", place: "Cheruthuruthy", language: "Malayalam", note: "The full sadya served at Onam, in the fixed order of dishes." },
      { label: "Thrissur variant", place: "Thrissur", language: "Malayalam", note: "A town version with small changes to the sequence and the number of curries." },
    ],
    related: ['gudeg-yogyakarta'],
  },
  {
    id: 'mole-poblano-puebla',
    title: 'Mole Poblano',
    category: 'cuisine',
    country: 'Mexico',
    state: 'Puebla',
    district: 'Puebla',
    village: 'Puebla',
    lat: 19.0414,
    lng: -98.2063,
    language: 'Spanish / Nahuatl',
    summary: 'A dark sauce of toasted chillies, nuts and spices, ground by hand and stirred for hours.',
    entry: [
      'Mole poblano combines several kinds of dried chilli with nuts, seeds, spices and a little chocolate. The ingredients are toasted separately and ground on a metate, then the sauce is cooked slowly.',
      'Recipes differ from family to family, and the account of its origin differs with them. It is associated with the feast days of Puebla and made in quantity for celebrations.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['puebla-cocina'],
    versions: [
      { label: "Puebla", place: "Puebla", language: "Spanish / Nahuatl", note: "The Puebla mole, ground on the metate in the long list of ingredients." },
      { label: "Oaxaca variant", place: "Oaxaca", language: "Spanish", note: "A different mole entirely in spirit, sweeter and built on another chile base." },
    ],
    related: ['noche-de-muertos-patzcuaro', 'ceviche-lima'],
  },
  {
    id: 'ceviche-lima',
    title: 'Ceviche',
    category: 'cuisine',
    country: 'Peru',
    state: 'Lima',
    district: 'Lima',
    village: 'Lima',
    lat: -12.0464,
    lng: -77.0428,
    language: 'Spanish',
    summary: 'Raw fish cured in citrus with chilli and salt, served at midday and eaten at once.',
    entry: [
      'Ceviche treats fish with lime juice, chilli, onion and salt. The cure is short — the fish is served while still firm and the liquid, leche de tigre, is drunk alongside.',
      'The dish is regional rather than national in origin: coastal towns each have their own fish and their own ratio of citrus to chilli. It is normally a midday dish, not a kept one.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['julio-campos'],
    versions: [
      { label: "Lima", place: "Lima", language: "Spanish", note: "The Lima ceviche, short-cured and served with the leche de tigre." },
      { label: "Coastal variant", place: "Chorrillos", language: "Spanish", note: "The older coastal version, market-side and eaten standing." },
    ],
    related: ['mole-poblano-puebla', 'orecchiette-bari'],
  },
  {
    id: 'gudeg-yogyakarta',
    title: 'Gudeg',
    category: 'cuisine',
    country: 'Indonesia',
    state: 'Yogyakarta',
    district: 'Yogyakarta',
    village: 'Yogyakarta',
    lat: -7.8014,
    lng: 110.3643,
    language: 'Javanese',
    summary: 'Young jackfruit stewed for hours in palm sugar and coconut milk until it turns mahogany.',
    entry: [
      'Gudeg is cooked in a clay pot over a low fire for most of a day, with palm sugar and coconut milk, until the jackfruit darkens. It is served with rice, an egg, chicken and a spiced coconut dish.',
      'Making it in volume can require a whole night of stirring, so households often buy it. The version sold in Yogyakarta is drier than the wetter style of nearby regions.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['darto-suryono', 'yogya-arts-board'],
    versions: [
      { label: "Yogyakarta", place: "Yogyakarta", language: "Javanese", note: "The Yogyakarta gudeg, slow-cooked jackfruit with palm sugar and coconut." },
      { label: "Solo variant", place: "Surakarta", language: "Javanese", note: "The Solo version, thinner and drier, with a different spice mix." },
    ],
    related: ['wayang-kulit-yogyakarta', 'onam-sadya-cheruthuruthy'],
  },
  {
    id: 'orecchiette-bari',
    title: 'Handmade Orecchiette',
    category: 'cuisine',
    country: 'Italy',
    state: 'Bari',
    district: 'Bari',
    village: 'Bari',
    lat: 41.1171,
    lng: 16.8719,
    language: 'Italian',
    summary: 'Semolina and water worked with a thumb and dragged across a board to form each piece.',
    entry: [
      'Orecchiette are made from durum flour and water only. The dough is rolled into a rope, cut, and each piece is pressed by thumb into a shell and dragged over a wooden board to give it ridges.',
      'The boards are often grooved with a knife for texture. In the old town of Bari the making is done outdoors on boards set out on stools, and the size varies with whoever is shaping it.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['sari-deluca', 'bari-pasta-archive'],
    versions: [
      { label: "Bari", place: "Bari", language: "Italian", note: "The hand-rolled orecchiette made on the board in the old town." },
      { label: "Salento variant", place: "Lecce", language: "Italian", note: "A slightly different shape and knife technique from further down the coast." },
    ],
    related: ['pizzica-galatina', 'bidos-karasjok', 'ceviche-lima'],
  },
  {
    id: 'turkish-coffee-istanbul',
    title: 'Turkish Coffee and Its Fortune',
    category: 'cuisine',
    country: 'Turkey',
    state: 'Istanbul',
    district: 'Fatih',
    village: 'Istanbul',
    lat: 41.0186,
    lng: 28.9497,
    language: 'Turkish',
    summary: 'Finely ground coffee boiled in a copper pot, served with grounds that are then read.',
    entry: [
      'The coffee is ground finer than for other methods and boiled in a brass or copper cezve. It is served with a glass of water and something sweet, and is sipped slowly.',
      'The grounds left at the bottom of the cup are turned out and read for augury — a folk practice attached to the drink rather than part of making it.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['istanbul-coffee'],
    versions: [
      { label: "Istanbul", place: "Istanbul", language: "Turkish", note: "The coffee ground very fine and boiled in the cezve, served with water and lokum." },
      { label: "Gaziantep variant", place: "Gaziantep", language: "Turkish", note: "A darker-roast variant served in a different cup, with a different serving order." },
    ],
    related: ['sema-konya'],
  },
  {
    id: 'shojin-ryori-kyoto',
    title: 'Shōjin Ryōri — Temple Cooking',
    category: 'cuisine',
    country: 'Japan',
    state: 'Kyōto',
    district: 'Kyoto',
    village: 'Kyoto',
    lat: 35.0116,
    lng: 135.7681,
    language: 'Japanese',
    summary: 'Vegetarian temple cuisine built on season, technique and what the garden gives.',
    entry: [
      'Shōjin ryōri is a Buddhist temple cuisine cooked without meat, fish or onions. Its rules are less a list of forbidden foods than a discipline of season and method.',
      'Dashi is made from kombu and shiitake rather than fish. Many dishes are made from tofu and yuba in forms that imitate other textures, and the menu changes with the month.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['kenji-morita', 'kyoto-shojin'],
    versions: [
      { label: "Kyoto temple", place: "Kyoto", language: "Japanese", note: "The temple vegetarian cooking, with the season dictating every course." },
      { label: "Eihei-ji variant", place: "Fukui", language: "Japanese", note: "The monastic version from another temple, plainer and with its own rules of preparation." },
    ],
    related: ['gion-matsuri-kyoto'],
  },
  {
    id: 'bidos-karasjok',
    title: 'Bidos — The Sámi Feast Stew',
    category: 'cuisine',
    country: 'Norway',
    state: 'Finnmark',
    district: 'Karasjok',
    village: 'Karasjok',
    lat: 69.4722,
    lng: 25.5135,
    language: 'Northern Sámi',
    summary: 'Reindeer stewed slowly with water and fat, served with flatbread for a gathering.',
    entry: [
      'Bidos is made with reindeer meat simmered in water and fat with simple seasoning. It is served with a flatbread and eaten with a spoon, often at a celebration or a gathering.',
      'The recipe is deliberately plain, and households differ on the cut of meat and the cooking time. It is one of the dishes served at a confirmation or a wedding.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['marit-bongo', 'sami-duodji'],
    versions: [
      { label: "Karasjok", place: "Karasjok", language: "Northern Sámi", note: "The reindeer stew as cooked in Karasjok, with the stock kept and reused." },
      { label: "Kautokeino variant", place: "Kautokeino", language: "Northern Sámi", note: "A neighbouring variant, with slightly different seasoning and cuts." },
    ],
    related: ['sami-joik-karasjok', 'orecchiette-bari'],
  },

  /* ------------------------------------------------------------------ */
  /* Oral Histories                                                      */
  /* ------------------------------------------------------------------ */
  {
    id: 'ainu-yukar-shiraoi',
    title: 'Yukar — Ainu Epic Chants',
    category: 'oral',
    country: 'Japan',
    state: 'Hokkaidō',
    district: 'Shiraoi',
    village: 'Shiraoi',
    lat: 42.5523,
    lng: 141.3561,
    language: 'Ainu',
    summary: 'Long first-person chants recited on a fixed rhythm, often voiced by a god now speaking as a human.',
    entry: [
      'Yukar are recited rather than sung melody: a steady two-part rhythm carries lines hundreds long. Many are narrated in the first person by a kamuy who has taken another form.',
      'The tradition was carried by a small number of reciters into the twentieth century, and was recorded from them before many forms were lost. Learners today work from those recordings.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'withheld',
    contributors: ['shiraoi-museum'],
    versions: [
      { label: "Shiraoi", place: "Shiraoi", language: "Ainu", note: "The yukar recited in Shiraoi, where the teller speaks as the animal." },
      { label: "Saru variant", place: "Saru", language: "Ainu", note: "The variant recorded upstream, with a different set of formulae." },
    ],
    related: ['dongba-baisha', 'icelandic-sagas-reykjavik'],
  },
  {
    id: 'sami-joik-karasjok',
    title: 'Joik',
    category: 'oral',
    country: 'Norway',
    state: 'Finnmark',
    district: 'Karasjok',
    village: 'Karasjok',
    lat: 69.4719,
    lng: 25.5109,
    language: 'Northern Sámi',
    summary: 'A song that is about someone or something rather than describing it — owned, not composed.',
    entry: [
      'A joik is not a song about a subject so much as a song for it: the singer joiks a person, a place, or an animal, and the melody belongs to that subject rather than to the singer.',
      'There is no fixed wording; syllables carry the melody. Joik was discouraged for a period by missionary and state pressure, and its return to public life is recent enough to be a live memory for many families.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['marit-bongo', 'sami-duodji'],
    versions: [
      { label: "Karasjok", place: "Karasjok", language: "Northern Sámi", note: "The joik as sung in Karasjok, without words and without a beginning or end." },
      { label: "Kautokeino variant", place: "Kautokeino", language: "Northern Sámi", note: "A neighbouring singer's variant of the same joik, with different melodic movement." },
    ],
    related: ['bidos-karasjok', 'sean-nos-carraroe', 'katajjaq-iqaluit'],
  },
  {
    id: 'dongba-baisha',
    title: 'Dongba Texts',
    category: 'oral',
    country: 'China',
    state: 'Yunnan',
    district: 'Lijiang',
    village: 'Baisha',
    lat: 26.8747,
    lng: 100.2344,
    language: 'Naxi',
    summary: 'Pictographic manuscripts read aloud by a priest, where the sign prompts the line rather than spelling it.',
    entry: [
      'The Dongba script is pictographic: the glyphs act as prompts to the reader, who supplies the wording from memory. The same text read by two priests may be rendered differently.',
      'The manuscripts are used in rites and held by dongba priests. A working knowledge depends on memorised recitation, and few new priests are being trained.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['lijiang-dongba'],
    versions: [
      { label: "Baisha", place: "Baisha", language: "Naxi", note: "The Dongba script and texts kept in Baisha, read by the ritual specialist." },
      { label: "Lijiang variant", place: "Lijiang", language: "Naxi", note: "The town variant, with more of the texts held in transcription than in performance." },
    ],
    related: ['ainu-yukar-shiraoi', 'sean-nos-carraroe'],
  },
  {
    id: 'sean-nos-carraroe',
    title: "Sean-nós Singing",
    category: 'oral',
    country: 'Ireland',
    state: 'Galway',
    district: 'Connemara',
    village: 'An Cheathrú Rua',
    lat: 53.2631,
    lng: -9.5792,
    language: 'Irish',
    summary: 'Unaccompanied singing with an ornate, personal line and no fixed tempo.',
    entry: [
      'Sean-nós is sung solo and without accompaniment. The singer sets the pace and ornaments the melody, so two singers of the same song produce quite different versions.',
      'The song is not sung at a set pitch or speed. Different districts favour different styles — the Connemara style is noted for its spare, unhurried ornament — and singers learn by listening in the house.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['mairtin-ohalloran'],
    versions: [
      { label: "Connemara style", place: "An Cheathrú Rua", language: "Irish", note: "The Connemara manner — spare, unhurried ornament — learned by listening in the house." },
      { label: "Donegal variant", place: "Gaoth Dobhair", language: "Irish", note: "The northern style, denser in ornament and with a different approach to the closing cadence." },
    ],
    related: ['baul-songs-birbhum', 'sami-joik-karasjok', 'dongba-baisha', 'icelandic-sagas-reykjavik'],
  },
  {
    id: 'katajjaq-iqaluit',
    title: 'Katajjaq — Throat Singing',
    category: 'oral',
    country: 'Canada',
    state: 'Nunavut',
    district: 'Qikiqtaaluk',
    village: 'Iqaluit',
    lat: 63.7486,
    lng: -68.5121,
    language: 'Inuktitut',
    summary: 'Two singers breathing rhythmically against each other until one laughs or runs out of breath.',
    entry: [
      'Katajjaq is a game played by two people facing each other, breathing in and out in alternating rhythm to produce a shared sound. The first to laugh or take a breath loses.',
      'The sounds imitate animals, wind and footsteps. The practice was suppressed by missionaries in the twentieth century, then taken up again in the 1980s, and it is now performed both as a game and on stage.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['qillaq-tunnuq'],
    versions: [
      { label: "Iqaluit", place: "Iqaluit", language: "Inuktitut", note: "The throat-singing game as played in Iqaluit, with the two singers inches apart." },
      { label: "Nunavik variant", place: "Kuujjuaq", language: "Inuktitut", note: "A regional variant with a different opening rhythm and different sounds imitated." },
    ],
    related: ['inuit-unikkaaqtuat-iqaluit', 'sami-joik-karasjok'],
  },
  {
    id: 'georgian-polyphony-kutaisi',
    title: 'Georgian Polyphonic Singing',
    category: 'oral',
    country: 'Georgia',
    state: 'Imereti',
    district: 'Kutaisi',
    village: 'Kutaisi',
    lat: 42.2500,
    lng: 42.7100,
    language: 'Georgian',
    summary: 'Three-part singing where separate voices are traditions in their own right, held by region.',
    entry: [
      'Georgian polyphony sets three voices in parallel motion. Rather than a melody with accompaniment, each voice is a distinct line, and the combination is the piece.',
      'Regional schools differ sharply — the low drone of Guria, the two-voice style of Svaneti, and the more chordal Imeretian style. Songs are learned by voice inside families and singing groups.',
    ],
    contributor: 'ROOTS editorial seed',
    attribution: 'permitted',
    contributors: ['elena-tsiklauri', 'imereti-archive'],
    versions: [
      { label: "Imereti", place: "Kutaisi", language: "Georgian", note: "The Imeretian style, chordal and more homophonic than its neighbours." },
      { label: "Guria / Svaneti variants", place: "Ozurgeti / Mestia", language: "Georgian / Svan", note: "Two contrasting schools: a low drone in Guria, a two-voice style in Svaneti." },
    ],
    related: ['amirani-epic-kutaisi', 'baul-songs-birbhum', 'sema-konya', 'nha-nhac-hue'],
  },
];

/** Every distinct country represented, in first-appearance order. */
export const storyCountries = Array.from(new Set(stories.map((s) => s.country)));

export function getStory(id: string): StoryRecord | undefined {
  return stories.find((s) => s.id === id);
}

export function storiesInCountry(country: string): StoryRecord[] {
  return stories.filter((s) => s.country === country);
}

export function storiesInState(country: string, state: string): StoryRecord[] {
  return stories.filter((s) => s.country === country && s.state === state);
}
