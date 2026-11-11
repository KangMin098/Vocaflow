// apps/web/src/lib/library/generated-book-covers.ts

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
  }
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
