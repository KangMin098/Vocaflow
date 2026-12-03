// apps/web/src/lib/library/generated-book-covers.ts
import readerFirstArtwork from './book-cover-registry.json'

interface BookCoverSource {
  id: string
  title: string
  cover_image_url?: string | null
}

// Bind artwork to both catalog identity and title so another edition cannot inherit it.
const GENERATED_BOOK_COVERS: Record<string, { title: string; url: string }> = {
  "ac506006-6147-4d23-8dba-72698eb7e9ae": {
    "title": "Pride and Prejudice",
    "url": "/images/catalog-artwork/pride-and-prejudice-20261111.webp"
  },
  "66b084a0-72a1-414a-98ea-3c27308772fc": {
    "title": "A Christmas Carol",
    "url": "/images/catalog-artwork/a-christmas-carol-20261111.webp"
  },
  "4e5376a7-16e6-4591-ab7f-763b70b862ad": {
    "title": "Great Expectations",
    "url": "/images/catalog-artwork/great-expectations-20261111.webp"
  },
  "3ad17074-9702-47dc-9271-2c07508a429c": {
    "title": "The Adventures of Tom Sawyer",
    "url": "/images/catalog-artwork/tom-sawyer-20261111.webp"
  },
  "e086d401-26c7-4625-8164-f1b72bde59ba": {
    "title": "The Blue Castle",
    "url": "/images/catalog-artwork/the-blue-castle-20261111.webp"
  },
  "081c63b7-c6f4-4c77-bf4f-fd55b08a734e": {
    "title": "The Odyssey",
    "url": "/images/catalog-artwork/the-odyssey-20261111.webp"
  },
  "0aa30fe1-f1b3-4f48-8777-e431b130f920": {
    "title": "The Adventures of Huckleberry Finn",
    "url": "/images/catalog-artwork/huckleberry-finn-20261111.webp"
  },
  "294e13f7-85c1-4281-aa54-2fbc35c1de42": {
    "title": "Anne of Green Gables",
    "url": "/images/catalog-artwork/anne-of-green-gables-20261111.webp"
  },
  "a545d48b-7ce5-49c1-8ea1-f1f61e33595e": {
    "title": "Treasure Island",
    "url": "/images/catalog-artwork/treasure-island-20261111.webp"
  },
  "5dc12236-88c4-4bae-a8da-5babf31a7350": {
    "title": "The Time Machine",
    "url": "/images/catalog-artwork/the-time-machine-20261111.webp"
  },
  "fa65783d-83f2-4707-a36a-3fca73e7c00f": {
    "title": "Through the Looking-Glass",
    "url": "/images/catalog-artwork/through-the-looking-glass-20261111.webp"
  },
  "cc1086b0-6a2d-425b-8e73-bb2706484e97": {
    "title": "Cranford",
    "url": "/images/catalog-artwork/cranford-20261111.webp"
  },
  "40b74f64-c3bc-4a95-9e52-3b19c9d77ee9": {
    "title": "Leviathan",
    "url": "/images/catalog-artwork/leviathan-20261111.webp"
  },
  "9124af41-6254-4b6e-b921-3c7a74cc4b97": {
    "title": "Twenty Years After",
    "url": "/images/catalog-artwork/twenty-years-after-20261111.webp"
  },
  "2ee87d41-2fd1-4017-9156-d5c861d17b1b": {
    "title": "Les Misérables",
    "url": "/images/catalog-artwork/les-miserables-20261111.webp"
  },
  "b7706416-107f-4758-9402-f90603c7310c": {
    "title": "A Study in Scarlet",
    "url": "/images/catalog-artwork/a-study-in-scarlet-20261111.webp"
  },
  "c2db1c21-f462-4e86-bf2a-d36edcd89808": {
    "title": "Anna Karenina",
    "url": "/images/catalog-artwork/anna-karenina-20261111.webp"
  },
  "31c64cfe-8fcf-413d-9ce0-7d04044277ab": {
    "title": "Gulliver’s Travels",
    "url": "/images/catalog-artwork/gullivers-travels-20261111.webp"
  },
  "3a27b0e4-45a5-42f4-9d73-c2efcc441362": {
    "title": "The Divine Comedy",
    "url": "/images/catalog-artwork/the-divine-comedy-20261111.webp"
  },
  "6affede9-b6c0-40c9-ac56-8909f692d701": {
    "title": "Dubliners",
    "url": "/images/catalog-artwork/dubliners-20261111.webp"
  },
  "79dd722e-ed1b-4b8b-a977-cbb4ecc058ee": {
    "title": "Peter and Wendy",
    "url": "/images/catalog-artwork/peter-and-wendy-20261111.webp"
  },
  "a099f749-0bab-4f76-a6fe-da98dae9044f": {
    "title": "Don Quixote",
    "url": "/images/catalog-artwork/don-quixote-20261111.webp"
  },
  "6636d829-0120-483d-b7ae-8aea25c10afb": {
    "title": "The Wealth of Nations",
    "url": "/images/catalog-artwork/the-wealth-of-nations-20261111.webp"
  },
  "8ac2ce0e-3762-4cf6-9b50-ff1eaaff0611": {
    "title": "Thus Spake Zarathustra",
    "url": "/images/catalog-artwork/thus-spake-zarathustra-20261111.webp"
  },
  "1486c4cb-0ac1-4147-8984-7607c1c525ee": {
    "title": "Tractatus Logico-Philosophicus",
    "url": "/images/catalog-artwork/tractatus-logico-philosophicus-20261111.webp"
  },
  "42f3bce4-5cae-4cda-ae40-f1da16d8ad99": {
    "title": "Hamlet",
    "url": "/images/catalog-artwork/hamlet-20261111.webp"
  },
  "37e67ddb-9b24-4121-a85b-9bdf4e357cf2": {
    "title": "Macbeth",
    "url": "/images/catalog-artwork/macbeth-20261111.webp"
  },
  "7342926e-3e0c-445c-856e-3ae505d3466f": {
    "title": "King Lear",
    "url": "/images/catalog-artwork/king-lear-20261111.webp"
  },
  "492ba39d-e4ed-4242-847c-8f18416d6a76": {
    "title": "Northanger Abbey",
    "url": "/images/catalog-artwork/northanger-abbey-20261111.webp"
  },
  "7d104710-ec65-437c-972a-8261c7a63144": {
    "title": "A Connecticut Yankee in King Arthur’s Court",
    "url": "/images/catalog-artwork/connecticut-yankee-20261111.webp"
  },
  "368b7861-48b9-478d-b15e-7e8236e364b2": {
    "title": "Children’s Stories",
    "url": "/images/catalog-artwork/childrens-stories-20261111.webp"
  },
  "84a04c2d-d9aa-411c-af6f-a627fc94c20f": {
    "title": "The Three Musketeers",
    "url": "/images/catalog-artwork/the-three-musketeers-20261111.webp"
  },
  "3c6ba094-65ec-42e1-993a-f9bcd33e1bae": {
    "title": "The Island of Doctor Moreau",
    "url": "/images/catalog-artwork/the-island-of-doctor-moreau-20261111.webp"
  },
  "a353ff94-a59b-4a24-aff4-b6eb07b8a792": {
    "title": "Five Weeks in a Balloon",
    "url": "/images/catalog-artwork/five-weeks-in-a-balloon-20261111.webp"
  },
  "1fb12722-2677-4bdf-ab5d-004f6e4005ea": {
    "title": "Bleak House",
    "url": "/images/catalog-artwork/bleak-house-20261111.webp"
  },
  "b6864c3c-eb1e-4847-8803-177f07ec4b8f": {
    "title": "A Little Princess",
    "url": "/images/catalog-artwork/a-little-princess-20261111.webp"
  },
  "a769194b-9d7e-4e47-bb6a-083d71e05c0f": {
    "title": "Tono-Bungay",
    "url": "/images/catalog-artwork/tono-bungay-20261111.webp"
  },
  "c4394931-79a4-416f-b083-68a2cef5ded8": {
    "title": "The Call of the Wild",
    "url": "/images/catalog-artwork/the-call-of-the-wild-20261115.webp"
  },
  "c6a06f99-8ebb-46f4-8896-528faa37d7f2": {
    "title": "The Jungle Book",
    "url": "/images/catalog-artwork/the-jungle-book-20261115.webp"
  },
  "c2e53cc1-95fa-431e-a61f-96410d7e0490": {
    "title": "Just So Stories",
    "url": "/images/catalog-artwork/just-so-stories-20261115.webp"
  },
  "7fae2c65-a2d8-4596-a9fa-a3c99ed84a73": {
    "title": "Much Ado About Nothing",
    "url": "/images/catalog-artwork/much-ado-about-nothing-20261115.webp"
  },
  "aadc1e2c-16d4-4872-bef5-5ace00b9910a": {
    "title": "As You Like It",
    "url": "/images/catalog-artwork/as-you-like-it-20261115.webp"
  },
  "2db5c18d-5594-45cd-94d5-29e7db339e77": {
    "title": "Henry V",
    "url": "/images/catalog-artwork/henry-v-20261115.webp"
  },
  "9a7ed1d2-c7b4-40ff-b0b7-79123ef77fa8": {
    "title": "Notre-Dame de Paris",
    "url": "/images/catalog-artwork/notre-dame-de-paris-20261115.webp"
  },
  "1983fc74-31cb-4fb9-a997-ec3fdd2a8477": {
    "title": "The Gambler",
    "url": "/images/catalog-artwork/the-gambler-20261115.webp"
  },
  "ce538c3a-e7d2-4c34-8630-49a2226b178e": {
    "title": "Anne of Avonlea",
    "url": "/images/catalog-artwork/anne-of-avonlea-20261115.webp"
  },
  "9e75984c-60aa-4bb3-8b21-5b8456404126": {
    "title": "The House of Mirth",
    "url": "/images/catalog-artwork/the-house-of-mirth-20261115.webp"
  },
  "2276c143-fde4-4089-bfd4-c6b449fab370": {
    "title": "The Age of Innocence",
    "url": "/images/catalog-artwork/the-age-of-innocence-20261115.webp"
  },
  "7c71827c-1063-4e7c-b967-e5aaff6021b0": {
    "title": "Tess of the d’Urbervilles",
    "url": "/images/catalog-artwork/tess-of-the-durbervilles-20261115.webp"
  },
  "29f37272-6c65-46b0-9e43-85b31324358d": {
    "title": "Richard III",
    "url": "/images/catalog-artwork/richard-iii-20261115.webp"
  },
  "261e53e1-2e6b-4c1d-aa43-b4e1ca0f7718": {
    "title": "The Comedy of Errors",
    "url": "/images/catalog-artwork/the-comedy-of-errors-20261115.webp"
  },
  "608f08b7-7aeb-4411-9c10-35576122d97a": {
    "title": "Antony and Cleopatra",
    "url": "/images/catalog-artwork/antony-and-cleopatra-20261115.webp"
  },
  "282428c2-d520-41a1-b558-ad6d92128ffe": {
    "title": "An Ideal Husband",
    "url": "/images/catalog-artwork/an-ideal-husband-20261115.webp"
  },
  "638b6926-5703-44c2-b937-a939665211fa": {
    "title": "A Woman of No Importance",
    "url": "/images/catalog-artwork/a-woman-of-no-importance-20261115.webp"
  },
  "9d9fd5f3-3589-4664-8f0f-5b33fbe26ec3": {
    "title": "Lord Arthur Savile’s Crime and Other Stories",
    "url": "/images/catalog-artwork/lord-arthur-saviles-crime-20261115.webp"
  },
  "392772de-139e-41de-bd8d-aaac0b5a4304": {
    "title": "The Wisdom of Father Brown",
    "url": "/images/catalog-artwork/the-wisdom-of-father-brown-20261115.webp"
  },
  "84393887-b268-4dd5-9c37-b16666771059": {
    "title": "Lord Jim",
    "url": "/images/catalog-artwork/lord-jim-20261115.webp"
  },
  "1caae460-89ae-428a-a53f-20a1f4b50e79": {
    "title": "Lost Illusions",
    "url": "/images/catalog-artwork/lost-illusions-20261115.webp"
  },
  "a1400815-1c2a-4fae-a966-cf449f0fd043": {
    "title": "Far from the Madding Crowd",
    "url": "/images/catalog-artwork/far-from-the-madding-crowd-20261115.webp"
  },
  "ddde97fa-6653-479d-b0c7-44f6f5730444": {
    "title": "The Mill on the Floss",
    "url": "/images/catalog-artwork/the-mill-on-the-floss-20261115.webp"
  },
  "cc800bb4-eeac-49d8-a4ab-f65ebe1fc7ab": {
    "title": "Household Tales",
    "url": "/images/catalog-artwork/household-tales-20261115.webp"
  },
  "fff11297-96b0-46ad-8e4d-7c036ec12ceb": {
    "title": "Winnie-the-Pooh",
    "url": "/images/catalog-artwork/winnie-the-pooh-20261115.webp"
  }
}

// Reviewed reader-first covers supersede earlier pilots. Original URLs stay intact.
for (const artwork of readerFirstArtwork.assets as { id: string; title: string; url: string }[]) {
  GENERATED_BOOK_COVERS[artwork.id] = { title: artwork.title, url: artwork.url }
}

function normalizeTitle(title: string): string {
  return title.replace(/[‘’]/g, "'").trim()
}

/** Learner-facing artwork; the catalog's original cover remains the fallback. */
export function isGeneratedBookCover(book: BookCoverSource): boolean {
  const artwork = GENERATED_BOOK_COVERS[book.id]
  return !!artwork && normalizeTitle(book.title) === normalizeTitle(artwork.title)
}

export function resolveBookCoverImageUrl(book: BookCoverSource): string | null {
  if (isGeneratedBookCover(book)) return GENERATED_BOOK_COVERS[book.id].url
  return book.cover_image_url ?? null
}
