// apps/web/src/lib/library/story/classic-art.ts
import 'server-only'
import manifest from '@/lib/reader/books/a-christmas-carol.json'
import { illustrationAssetBase } from '@/lib/reader/illustration-storage'
import { isOwnStorageUrl } from '../storyweaver-gates'
import type { ClassicSource } from './classic-source'

// Reader의 720 WebP 48점을 직접 대조했다. 모두 720×1080.
// 첫 값은 파일 바이트의 SHA-256, 두 번째는 480·720 두 파일의 해시로 만든 저장소 키다.
// 원서 검수와 별도로 판본 재사용 권리는 발행 단계에서 확인해야 한다.
const verified: Record<string, [string, string]> = {
  'ch01-p01': ['8f398de99e0c725ba48add60e8b81eadff79b3740e8eec8b73f08799d06ab79e', '9fe190cd27773273a53ba6cf2f8472477cbb6b95f7ac5765766d92a8fc36a783'],
  'ch01-p02': ['832af0f85e93952398a0601dd6adc8c18d260164f468f232e3a6b58905d933b8', 'bc1135876fa9fddefa7c65010042f7c1292b2f207729782b3ec13b0541623531'],
  'ch01-p03': ['eecbc52548d18739af8c8cad4c24508764971438f150022e5ab1ec01d26c26d5', '0c474a11cac4c9c63ccf436d4f76f79769cdcc746ac207b8b6d708c42b067be2'],
  'ch01-p04': ['419eeceddd2fccc35fee99589a07239e93c45a615bacfd834348e86829c0d1cf', '1db7fa488384ae7255ee846192b3cab5612a96b7806d6228f64776030e95e5d6'],
  'ch01-p05': ['39ec2dba0f25f90c95545a9c67b089d35ea63078bf13f879ccdf604007c109b6', '18631970ab91aa2ed8e65a4a05677272530b56d3fa5b68cb544b27a4741414c9'],
  'ch01-p06': ['bbd1008aa1d6c402762a9a41872e882219682dc5ca8d4d7820ed71feeafcb6b1', '532cf6062cf972cba8676671cca7a46ea1b8185f863eca49888256db0c3a5e20'],
  'ch01-p07': ['c18c47b20e792a77f42150f12286ccf7898af61aa000249d3f030dc3024ad62b', 'e52cdfb39d99c652b2b7f535451fb422afe26c164984e0e09fb76b5d4ab26752'],
  'ch01-p08': ['4dfd08f373b80fa621eaa78f23d3456bb7fda59a8758ea3f220c7892b993b89f', 'c2cf4cfc2ebf1f8536c78e8e371728263a389a966a91a94b831fd71a8e71c724'],
  'ch01-p09': ['544c4afbf8573fe2b45e172e32d069a781310056ddef19f6d3dd57e801c0dfd9', '45bb711ff9d994b3927f945b06aa140ca86fede71ea0defb5bdf01043f2d8891'],
  'ch01-p10': ['aa2da2f8c0eca576b25136bb6aacb9d966fafef3bfd57ea1bc47c16eacf2fffc', '9647a1b47936e1edc6072226503aa9cf462625930119b091b816299a7aac6d99'],
  'ch01-p11': ['2bc40ff99515ae8f6c19e1481747cc665a82fe2fed405bceed5e91f768d79148', 'a816e4e603a5357029c8ff2cee06ad26052183dbe979b7f839cef5549eb9e1fe'],
  'ch02-p01': ['f64061dab3990080d4e713472549b93f2dd8994605c2dc4d58fbb6c3bf513217', 'd6113d1aea0bc151bebb3af72a2a2609f216d61ee2e268e9ad652c62ee20f9fe'],
  'ch02-p02': ['3dcc1f24342f9d7a35e1cab174bb2c74fec455919c61b906dc5d2410933aed53', '5be7b8121d383afa53a534e41e30cc8470f30207a9491a18e4eee78eb9f182eb'],
  'ch02-p03': ['8c2bf12abab80fec70408f94acdeb805c4ffd6d9033b7f8aae673c150db21b42', 'eba09e156ae363c5858ce4f747aaa79f7a59b6cd62fc254155bf21a31b31407f'],
  'ch02-p04': ['70d70689064ce23a184cad3b5ae3b96e962ea975fb95b9912d4f715988e068ed', 'a7b9b201c1c390fa758ad687d4059cfadf37c33a426d0b50733e37c4e426ee5b'],
  'ch02-p05': ['85fd3d28818f4c2c7ea6cc6a4d461d240c5569a8dff0145fc85ff58644a6d8b7', '5f47aaa343279ca5d215b06e5266ffb74e5793aceddf615bad83d282997191d5'],
  'ch02-p06': ['b1adf3fc1336a2e732b8abbeb04efd17190f523b579c9a2a4f72d609aa53b8e0', '137598cd7d6bce81186d444ba5e462f9888e7a3479aadb9014f97c049713bab2'],
  'ch02-p07': ['2392ae330c785b666ff03938c382403ce8573848474edc9408b080784d28f415', '5dd69b4387acfd87383ed0ec1a385629692d972ba4e947cc0c10bb5253696cc6'],
  'ch02-p08': ['b31c3b5ef082889e4eaab4dc0b006c86031cfa4852e4400af243d6b241efc556', '5be552d6a3ee5957b8c27ff023cfddcb74a0bb2fc6804731456d5ef924b2d6cb'],
  'ch02-p09': ['b706ca9cfa4f299935c13a1d7460818f8ecd475794d6c84e604472de8ac191c8', 'f3f334ad17d55d51e70c2e9e9b35c15b20aa5fa21cfd8838d2ef573c7954c52c'],
  'ch02-p10': ['b6e4c44e34a273cc3952d0bd427b8a3d198c73277b00871fe851030049009241', '27350379dd000631f8129390fc765403dadb7c71ab7a2c25a1d45a0161824901'],
  'ch03-p01': ['7867066c35881d2cd6bb0f8d8c592d44425bdd3e13916c236b253ea122a6225b', '8fb42cc1a5ce2f81d84af6be707c0968b8864704f45b1c939e2f8fdea60044e2'],
  'ch03-p02': ['63d2ff71d7ff9864e112e05702e19efe0b57e6d64a56daa48a7d787a3ca0783b', '2535bc3c1a10a02bbc353cebb253dfd5833061e155defefc50c2b87e4b9999d4'],
  'ch03-p03': ['7792ab82bda84b70ebf2b6a7dfcdba2bc113ff44e2ae43852bac1536a28cd613', 'b33aaf426f096cd117d947f68f2cc5fa68868a08c4972afc84d79fe10f57f8d9'],
  'ch03-p04': ['a6a0828eced645270f668b1dd9327f62d26be26e742e1ef00eb6db6b6620271d', '0b92df2c409de239d49c22540e93b464074e4cd3f39762fe2f05362ad76029a7'],
  'ch03-p05': ['56df577f66963aeb9eeec1c82de76970d97510664c8c1ff0f8cbbb32975d1ca2', 'bbdce147bb9f3e186c789a3dfe28fd2fc5c50eadea7d3e0127239733599f456c'],
  'ch03-p06': ['5fe8ff8b8b82f4042f18834a7d41c3275e93719b287e33b101b70c038e51ca97', '2e0747afe0ef3b10281243908040d937080ce45234594f5ccefaf6a98793dbd8'],
  'ch03-p07': ['3684d3c823ca82e062fa65defec490595c51b9c59e0dc086312e25c82e6cc8df', '192f577ab8fe5dd46258f4689117276ccf9d9b9277db7ac196c5a0b1521609e0'],
  'ch03-p08': ['6ad7551334dc8cfc127ea65f3fcb25f0f62abc83bb9cd82abd4a246e9c783106', '7bac8bd172cada159629d0fd32c12d7f59b2aa104962f419da8b2987f828df37'],
  'ch03-p09': ['d713a8e6a12a94dad1a9f5e420ec51c0e5b74bb504e95e8d07e1a19a78d0e3af', '327d48029f8ca67b6024cccd0dc1c7e7739c9a9858d47e7dd4109d24e24e1665'],
  'ch03-p10': ['cb3003b9790ac697f0b091ab786c3ed490b8d83d634cf244d1918004e7ce53a9', '9e9bb5df90801fb95866cd86bd794d0e9589d106e417728250a7fe11a27306ea'],
  'ch03-p11': ['e2166a1d4e5e5f313c73f8a8d4b3a85faf9e9aea717ac16fd53f9fff9032b01a', '62c1ad0739f40da6ab0c7ca99dda32082e958198b12a18c5a70a1ed68ca2c00d'],
  'ch03-p12': ['82cbbe4ee05d681347dcde034b93cff654827fbdd29bd9a75afbb9e56db28e1a', '48d190c7268580954a28fffe054936db1be55a6720f20e1f48d11638c063edf2'],
  'ch03-p13': ['d8598aa1008a239ce53cd90d506847140d4657f436453ff438677e2828d54ee9', '5d566b89396e4e40cb7ba14c4bc937e8c85d65c1a3fe7e813ce1ae9bdd8f0161'],
  'ch03-p14': ['7468b427763d4f525735735f242be9bcb0d3273c44c4e075b798ba36d44793fe', '319e61526937eafbd63987efd2c1f078ea10980f943662fa165c2008a1ac750b'],
  'ch04-p01': ['fe856cbb415c370f157a6f44439a0e4672dbeb284e83abde834af9c4d6e72af2', '13ea036d121f7c0d7118df515ed60cadf4d1109e0b96a147445060527c4d0b0b'],
  'ch04-p02': ['b1fa79839a4ea1772f6eba37f69726a3173133666d3ee52ba392043d8942d0f1', 'ae33375346fbcc53903c2f268b433e8ca8fb0d8761f8eab869aa7b56b723f953'],
  'ch04-p03': ['7855c88377e887f59ec164818a64bab778307ba9f8b666fa074c591f385e05cb', '6e63f2ef1c5763db03ceb4a79380183552c2be948089d99d13a3708d837ef0e5'],
  'ch04-p04': ['84410e3879aa478e26b826615663beabf7ba5ace3e4b28a2d93e426d2a1bf166', '6d390c669e769e9b83a00f087a1e2059a151199dd32b38465d1b1a06176688be'],
  'ch04-p05': ['ed048322063647d18b4c7ea847089a2d5e6174daab083484e955ae25175a6bf0', '9dcbcc885c2605b48806eb054062259cb7f38f6f4471e70769215af4558a932f'],
  'ch04-p06': ['b6f216bdfbf7f82a54911db85a8c31b9bcb824668b66ccbadfa68a2a532f8ae6', '17f9278f2d11ffa4e9d061df273534695d4a5161af003c1764b818e6b84628cc'],
  'ch04-p07': ['b1a9c6531e0dbbee57be1f2a4bc3f8550b2330df82e12b26440242b6743804cd', 'b0656301a9c0c37a87874344b9c5fb05f34413f82bc464b41e0d58b7ae2338ad'],
  'ch04-p08': ['dec880121171ee4c4bf08ff5c4bb1105e23c83c40dc7f4e6ca7a6140ba213fa8', '5a96e029a2d28f700b7ed490270798c0222af360924f486b7ee4854553c149be'],
  'ch04-p09': ['ee1d5d53b412f184f547683084357ed2b8875917355322f49bf27837fe33f149', 'bb02b87f1395ee369e68de81d68c52c8d9beac38f069fbf95efe3074b9c0d9e1'],
  'ch05-p01': ['edadc14b5dbd762eca4ad8142ca62aa6fa0bfc1f72770f3f2351aa5320d264fa', 'b18a95f46346e4871bfde3804e7d003f172b4f3644cb29057527cd402a60b654'],
  'ch05-p02': ['e72314e457c93c8256dc5d18ef1ecc4f8e41a44e56c6dd4995630d934506b955', 'f1bec8e9e55ef79d3fd6bef7f0b37c40265ff9ac38d114a808a289d837d7c1ff'],
  'ch05-p03': ['d33979aafacdfbaa8a7c747d302ddaa5819bd2793d1a413b6579485e09a7cd4a', '2af66a61558577cd8cb6c2d36aa28a7c9afe219baf863104648606609dadb930'],
  'ch05-p04': ['ff29a40e1010675f8efdd585d26e48f5b49bfd7c3a875396e1b182173ee12557', '536adefc62379f2a45bf19f12ec4f4e5c10caa57d406b1f28cde172f4d1d3fda'],
}

const art = manifest.chapters.flatMap(chapter => chapter.pages.map(page => {
  const key = page.imageBase.split('/').at(-1)!
  const entry = verified[key]
  if (!entry || page.imageBase !== '/reading-illustrations/a-christmas-carol/' + key) return null
  return {
    chapterIndex: chapter.chapter, sourceHash: chapter.sourceHash, pageNumber: page.number,
    imageBase: page.imageBase, alt: page.alt, sha256: entry[0], digest: entry[1],
  }
}))

/** 검수된 720px 이미지의 해시만 받는다. 요청에서 받은 주소로는 리다이렉트하지 않는다. */
export function classicArtUrl(sha: string): string | null {
  const page = art.find(item => item?.sha256 === sha)
  if (!page) return null
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, '')
  if (!origin?.startsWith('https://')) return null
  const base = illustrationAssetBase(page.imageBase, {
    reader_illustration_provider: 'supabase',
    reader_illustration_assets: { [page.imageBase]: page.digest },
  })
  return base && isOwnStorageUrl(base, origin) ? base + '-720.webp' : null
}

interface Placement {
  chapterIndex: number
  pageNumber: number
  unit: number
  after: number
}

interface InheritedAsset {
  origin: string
  illustration?: { sha256: string; alt_ko: string; width: number; height: number } | null
}

const originalHashes = new Set(art.flatMap(page => page ? [page.sha256] : []))

/** 판본의 전체 자산을 받는다. 원서 SHA를 새 제작물로 표시하면 상속 권리 확인이 빠지므로 거부한다.
 * 별도 제작한 그림은 상속 순서에서 제외한다. 이용 권리와 판본 배치 검토는 별도로 필요하다. */
export function matchesClassicArt(bookId: string | null, assets: readonly InheritedAsset[]): boolean {
  if (!Array.isArray(assets)) return false
  const inherited: InheritedAsset[] = []
  for (const asset of assets) {
    if (asset?.origin === 'inherited_from_source') inherited.push(asset)
    else if (asset?.origin !== 'newly_produced' || (asset.illustration && originalHashes.has(asset.illustration.sha256))) return false
  }
  if (inherited.length === 0) return true
  if (bookId !== manifest.bookId || inherited.length !== art.length || art.length !== Object.keys(verified).length) return false
  return art.every((page, index) => {
    const asset = inherited[index]
    const image = asset?.illustration
    return !!page && asset?.origin === 'inherited_from_source' && !!image &&
      image.sha256 === page.sha256 && image.alt_ko === page.alt && image.width === 720 && image.height === 1080
  })
}

export function resolveClassicArt(source: ClassicSource, placements: readonly Placement[]) {
  return placements.map(({ chapterIndex, pageNumber, unit, after }) => {
    const page = art.find(item => item?.chapterIndex === chapterIndex && item.pageNumber === pageNumber)
    const chapter = source.chapters.find(item => item.chapterIndex === chapterIndex)
    const image = source.illustrations.find(item => item.chapterIndex === chapterIndex && item.pageNumber === pageNumber)
    if (source.bookId !== manifest.bookId || !page || chapter?.sourceHash !== page.sourceHash || !image ||
      image.alt !== page.alt || image.imageUrl !== classicArtUrl(page.sha256) || image.imageUrl !== image.imageBase + '-720.webp') {
      throw new Error('원서와 검수된 삽화 파일의 연결이 일치하지 않습니다.')
    }
    if (!Number.isSafeInteger(unit) || unit < 0 || !Number.isSafeInteger(after) || after < 0) {
      throw new Error('삽화의 회차와 문단 위치를 확인하세요.')
    }
    return { unit, after, sha256: page.sha256, alt: page.alt, width: 720, height: 1080 }
  })
}
