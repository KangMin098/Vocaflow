/** The article ID is non-unique and can straddle a page boundary.
 * Follow the unique UUID primary key even when a server caps the page size.
 */
export async function* articleItemPages(get) {
  let cursor = ''
  for (;;) {
    const query = 'csat_dcp_items?kind=eq.article&select=id,ref_id,type&order=id.asc&limit=1000' +
      (cursor ? '&id=gt.' + cursor : '')
    const rows = await get(query, '문항 조회')
    if (!Array.isArray(rows)) throw new Error('item_page_invalid')
    if (!rows.length) return
    for (const { id } of rows) {
      if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) || id <= cursor) {
        throw new Error('item_cursor_not_advancing')
      }
      cursor = id
    }
    yield rows
  }
}
