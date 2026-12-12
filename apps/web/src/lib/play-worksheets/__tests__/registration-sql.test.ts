// apps/web/src/lib/play-worksheets/__tests__/registration-sql.test.ts
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
const root = resolve(process.cwd(), '../..')
const sql = readFileSync(resolve(root, 'scripts/kids/expansion/worksheet-registration.sql'), 'utf8')
const rollback = readFileSync(resolve(root, 'scripts/kids/expansion/worksheet-registration-rollback.sql'), 'utf8')
const base = JSON.parse(readFileSync(resolve(root, 'scripts/kids/expansion/island-one.bundle.json'), 'utf8'))
let db: PGlite
beforeEach(async () => {
  db = new PGlite()
  await db.exec(`
    create table textbook_volume_renders(
      series text,band smallint check(band between 0 and 11),step smallint check(step between 1 and 7),
      volume_title text not null,school_band text,units smallint not null check(units>0),items smallint not null check(items>=0),
      auto_passed smallint not null,auto_total smallint not null check(auto_total>0),failed_checks text[] not null,
      explained_batch smallint not null,explained_rule smallint not null,brand_fingerprint text not null,colophon jsonb not null,
      out_path text not null,status text not null,status_reason text,primary key(series,band));
    create table play_content_bundles(id text,revision text,status text check(status='published'),manifest jsonb,manifest_sha256 text,review jsonb,created_by uuid,primary key(id,revision));
    create table play_bundle_releases(channel text primary key,bundle_id text,bundle_revision text,foreign key(bundle_id,bundle_revision) references play_content_bundles(id,revision));
    create function immutable_bundle() returns trigger language plpgsql as $$ begin raise exception 'immutable'; end $$;
    create trigger immutable_bundle before update or delete on play_content_bundles for each row execute function immutable_bundle();
  `)
  await db.query("insert into play_content_bundles values('sound-island-launch','1','published',$1,'40c47676c49b5e4c4b9543b0c489f22e92ca469176fea529d9f4695c3fcbaaae','{}',null)", [base])
  await db.exec("insert into play_bundle_releases values('default','sound-island-launch','1')")
})
afterEach(async () => { await db.close() })

describe('exact unapplied Play worksheet registration SQL', () => {
  it('registers rendered sheets and only a source-reference bundle delta, then safely reruns', async () => {
    await db.exec(sql)
    const first = await db.query<{ status: string; step: number; items: number; colophon: unknown }>("select status,step,items,colophon from textbook_volume_renders where series='everyen-play'")
    expect(first.rows[0]).toMatchObject({ status: 'rendered', step: 1, items: 0 })
    const bundles = await db.query<{ revision: string; manifest: typeof base }>('select revision,manifest from play_content_bundles order by revision')
    expect(bundles.rows).toHaveLength(2)
    expect(bundles.rows[0].manifest).toEqual(base)
    const next = bundles.rows[1].manifest
    expect(next.courses).toEqual(base.courses)
    expect(next.quizzes).toEqual(base.quizzes)
    expect(next.units).toEqual(base.units)
    expect(next.sourceRefs).toEqual([{ kind: 'worksheet', id: 'everyen-play:0', unitId: 'sky-things' }])
    await db.exec(sql)
    expect((await db.query('select * from textbook_volume_renders')).rows).toHaveLength(1)
    expect((await db.query('select * from play_content_bundles')).rows).toHaveLength(2)
    expect((await db.query<{ colophon: unknown }>('select colophon from textbook_volume_renders')).rows[0].colophon).toEqual(first.rows[0].colophon)
  })
  it('preserves existing worksheet content and rolls back when the collection differs', async () => {
    await db.exec(sql)
    await db.exec("update textbook_volume_renders set colophon=jsonb_build_object('other','preserve')")
    await expect(db.exec(sql)).rejects.toThrow('Existing worksheet content differs')
    await db.exec('rollback')
    expect((await db.query<{ colophon: unknown }>('select colophon from textbook_volume_renders')).rows[0].colophon).toEqual({ other: 'preserve' })
  })
  it('rejects a changed active release before creating any worksheet row', async () => {
    await db.exec("update play_bundle_releases set channel='other'")
    await expect(db.exec(sql)).rejects.toThrow('Active release changed')
    await db.exec('rollback')
    expect((await db.query('select * from textbook_volume_renders')).rows).toHaveLength(0)
    expect((await db.query('select * from play_content_bundles')).rows).toHaveLength(1)
  })
  it('recovers the prior release without removing any worksheet, bundle or course', async () => {
    await db.exec(sql)
    await db.exec(rollback)
    await db.exec(rollback)
    expect((await db.query<{ bundle_revision: string }>('select bundle_revision from play_bundle_releases')).rows[0].bundle_revision).toBe('1')
    expect((await db.query('select * from textbook_volume_renders')).rows).toHaveLength(1)
    expect((await db.query('select * from play_content_bundles')).rows).toHaveLength(2)
  })
})
