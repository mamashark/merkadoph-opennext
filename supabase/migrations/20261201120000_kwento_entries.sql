-- Kwentong Sari-Sari (spec v3, local/kwentong-sari-sari-spec.md §0 #11 and §7; Arvid's review M1–M3, m1, m5, m6, m12;
-- Sig's security review M1, M2, m3, m7, m10; Dana's privacy review D1, D2, m5).
-- DRAFT v2 (Bea, 2026-12-01): not applied. v2 folds in Sig's and Dana's pre-apply fixes (Kay's decision #11). Sig
-- re-checks the changed lines, then Kay's OK. There is no staging database (Sig m11): apply it to production with the
-- Supabase MCP `apply_migration` so it is recorded in the migration history (never `supabase db push` here, Sig m9),
-- then run the anon/authenticated RLS tests straight away.
--
-- An archive of short stories from the Merkado PH shop at Torslanda torg: one-liners, counter notes and photo stories,
-- one table. `kind` (oneliner | note | photo) is stored and written by the save action from kwentoKind() in
-- src/lib/kwento-shared.ts (the 25/150-word rule is app-side); the DB only checks that it agrees with the photos, except
-- on archived rows (Sig M2: withdrawal sets photos = [] and keeps kind = 'photo' as the record of what the story was).
-- photo_count is a stored generated column, so the wall and the homepage read the cover + a count, not every photo.
--
-- Public reads use column-level grants, exactly as Bulletin (Arvid M1): the consent and source columns, archived_at and
-- created_at (Sig m3) are never readable with the public key, and columns added later stay private until granted.
-- Public loaders must therefore list their columns (no select("*")). No insert/update/delete policies: admin writes go
-- through the service role after requireAdmin(). author_id was dropped (Dana m5: never set; the audit log has the actor).
--
-- Consent (Arvid M3, Kay #11), enforced for published rows whatever writes them:
--   * a credit_name or a sign_off needs consent_named (Dana D1; any sign-off counts, the DB can't tell a name from a
--     greeting). So does any photo credit other than empty or "Merkado PH", any case (Sig O1, Kay 2026-12-01: checked
--     here and by Zod; same rule as isNamedPhotoCredit() in kwento-shared.ts).
--   * photos need the photo_people attestation; story_people (does the story identify someone?) is always required
--     (Dana D1/D2: none | not_identifiable | consented | consented_guardian; photo_people: none | consented |
--     consented_guardian).
--   * consent follows the content (Sig M1, trigger kwento_entries_consent_reset): a new name in credit_name, sign_off or
--     a photo credit resets consent_named, and a new photo URL resets photo_people, unless the same update ticks consent
--     afresh (the value changes) or re-confirms it (the save action stamps consent_named_at / photo_people_at with a
--     time later than the stored one; Sig O2: null or an older or equal stamp does not count).
--   * archived_at is set exactly when status = 'archived' (Sig m7), so a re-published story never carries an old
--     withdrawal date into the retention clock.
-- Retention (Kay #11, replaces #9; src/lib/maintenance.ts, build step, not in this migration): an archived row is
-- deleted (with its redirects, R2 prefix and proof) 24 months after archived_at, filtered on status = 'archived'; a
-- never-published draft untouched for 12 months is deleted with its R2 prefix.
--
-- Additive: one new table and one trigger function, plus kwento_entries added to the shared-tag functions and the
-- tag_usage view (copied from 20261125120000_bulletin_items.sql; compared with the live DB on 2026-12-01: identical).
-- Relies on public.set_updated_at() and public.content_tags_sync(). Safe to run twice (if not exists / or replace /
-- drop … if exists); the table's columns and checks are only created with the table, so a later change needs its own
-- migration.
--
-- Rollback (needs Kay's OK and an export first once real stories exist; delete the R2 prefix kwento/ separately):
--   begin;
--   drop table if exists public.kwento_entries; -- drops its triggers too
--   drop function if exists public.kwento_consent_reset();
--   -- restore tag_rename / tag_delete / tag_usage from 20261125120000_bulletin_items.sql (drop the kwento lines and
--   -- the kwento column; recreate the view, then re-apply its revoke/grant)
--   delete from public.redirects where source = 'auto' and note = 'Slug changed (kwento_entries)';
--   commit;
--   notify pgrst, 'reload schema';

begin;

------------------------------------------------------------------------------
-- Entries
------------------------------------------------------------------------------
create table if not exists public.kwento_entries (
	id uuid primary key default gen_random_uuid(),

	-- The story
	slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) <= 80),
	title text not null check (char_length(title) between 1 and 200 and title ~ '\S'),
	body text not null default '' check (char_length(body) <= 1500), -- app rule: ≤ 150 words
	language text not null default 'en' check (language ~ '^[a-z]{2,3}(-[A-Z]{2})?$'), -- 'fil', 'ceb', 'sv', 'en'
	translation text check (char_length(translation) <= 600), -- English translation when language <> 'en'
	kind text not null check (kind in ('oneliner', 'note', 'photo')), -- set by the save action, never by the editor
	-- [{ url, thumb_url, alt, caption, credit, width, height }]; URLs under <MEDIA_URL>/kwento/<id>/ (app check)
	photos jsonb not null default '[]' check (
		jsonb_typeof(photos) = 'array' and jsonb_array_length(photos) <= 20 and pg_column_size(photos) <= 32768
	),
	-- The wall and the homepage show the cover (photos->0) and this count; the story page reads the whole array.
	photo_count integer generated always as (jsonb_array_length(photos)) stored,
	story_date date, -- month precision stored as the 1st, year precision as Jan 1
	date_precision text not null default 'none' check (date_precision in ('day', 'month', 'year', 'none')),
	credit_name text check (char_length(credit_name) <= 120), -- null = shown as "a suki"
	sign_off text check (char_length(sign_off) <= 120),
	hotspot_id text check (hotspot_id ~ '^[a-z0-9-]{1,40}$'), -- an /our-story hotspot id (list lives in our-story-content.ts)
	tags text[] not null default '{}' check (cardinality(tags) <= 20 and pg_column_size(tags) <= 4096),
	sort_order integer not null default 0, -- optional weight, higher first
	featured_home boolean not null default false, -- the homepage band pick

	-- Publication
	status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
	published_at timestamptz,
	archived_at timestamptz, -- private: when it was withdrawn (starts the 24-month retention clock)

	-- Private: consent and sources (never granted to anon/authenticated)
	consent_named boolean not null default false,
	consent_named_at timestamptz, -- when the editor last confirmed consent_named (stamped by the save action)
	photo_people text check (photo_people in ('none', 'consented', 'consented_guardian')),
	photo_people_at timestamptz, -- when the editor last confirmed photo_people (stamped by the save action)
	story_people text check (story_people in ('none', 'not_identifiable', 'consented', 'consented_guardian')),
	consent_notes text check (char_length(consent_notes) <= 1000),
	source_notes text check (char_length(source_notes) <= 1000),

	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),

	constraint kwento_entries_published_has_time check (status <> 'published' or published_at is not null),
	-- Sig m7: set on withdrawal, cleared when the story leaves 'archived' (the save action does both).
	constraint kwento_entries_archived_time check ((status = 'archived') = (archived_at is not null)),
	constraint kwento_entries_published_has_body check (status <> 'published' or body ~ '\S'),
	-- The card follows the content (spec §2): photo stories have photos, text stories have none. Archived rows are
	-- exempt (Sig M2): withdrawal deletes the photos and sets photos = [] but keeps kind = 'photo'.
	constraint kwento_entries_kind_matches_photos check (status = 'archived' or (kind = 'photo') = (jsonb_array_length(photos) > 0)),
	constraint kwento_entries_date_precision check ((date_precision = 'none') = (story_date is null)),
	constraint kwento_entries_date_normalised check (
		(date_precision <> 'month' or extract(day from story_date) = 1)
		and (date_precision <> 'year' or (extract(month from story_date) = 1 and extract(day from story_date) = 1))
	),
	-- Consent (Arvid M3, spec §9, Kay #11). Drafts and archived rows may be incomplete.
	constraint kwento_named_has_consent check (status <> 'published' or (credit_name is null and sign_off is null) or consent_named),
	-- Sig O1: a photo credit that isn't empty or "Merkado PH" (any case, spaces, tabs or line breaks around ignored)
	-- may name a person.
	-- jsonpath \s depends on the database locale, so the regex uses an explicit [ \t\n\r] class (the SQL literal keeps
	-- the backslashes; jsonpath reads \t as a tab), the same set as isNamedPhotoCredit() and the trigger below.
	-- A credit that is not a string or null (an object, number or boolean) counts as named.
	constraint kwento_photo_credits_have_consent check (
		status <> 'published' or consent_named
		or not jsonb_path_exists(photos, '$[*].credit ? ((@.type() != "string" && @.type() != "null") || !(@ like_regex "^[ \t\n\r]*(merkado ph)?[ \t\n\r]*$" flag "i"))')
	),
	constraint kwento_photos_have_attestation check (status <> 'published' or jsonb_array_length(photos) = 0 or photo_people is not null),
	constraint kwento_story_has_attestation check (status <> 'published' or story_people is not null)
);

comment on table public.kwento_entries is 'Kwentong Sari-Sari: short stories from the Merkado PH shop (one-liners, counter notes, photo stories).';
comment on column public.kwento_entries.kind is 'oneliner | note | photo, written by the save action from kwentoKind(); the editor never sends it. Kept on archived rows whose photos were deleted.';
comment on column public.kwento_entries.photo_count is 'Generated: jsonb_array_length(photos). The wall shows the cover and this count.';
comment on column public.kwento_entries.credit_name is 'Shown as the credit; null = "a suki". Published only with consent_named.';
comment on column public.kwento_entries.sign_off is 'Shown publicly. Published only with consent_named (it may hold a name).';
comment on column public.kwento_entries.consent_named is 'Private. Everyone named in the credit, sign-off and photo credits agreed (proof in Microsoft 365). Reset by kwento_entries_consent_reset when a new name appears.';
comment on column public.kwento_entries.photo_people is 'Private. none = no recognisable people; consented = everyone recognisable agreed; consented_guardian = the same, children with a guardian''s OK. Reset when a new photo is added.';
comment on column public.kwento_entries.story_people is 'Private. Does the story identify someone? none = not about a particular person; not_identifiable; consented; consented_guardian (a child, with a guardian''s OK).';
comment on column public.kwento_entries.consent_notes is 'Private. Where the proof is and what was agreed. No contact details, no children''s names or ages.';
comment on column public.kwento_entries.source_notes is 'Private. Where the story comes from. No names of other people, no contact details.';
comment on column public.kwento_entries.archived_at is 'Private. Set exactly while status = archived; the row is deleted 24 months later (housekeeping cron).';
comment on column public.kwento_entries.hotspot_id is 'Links the story to an /our-story hotspot (ids in src/lib/our-story-content.ts).';

-- Indexes for the real queries (Arvid m12). Small on purpose at this row count.
create index if not exists kwento_entries_wall_idx on public.kwento_entries (sort_order desc, published_at desc) where status = 'published';
create index if not exists kwento_entries_kind_idx on public.kwento_entries (kind, sort_order desc, published_at desc) where status = 'published';
create index if not exists kwento_entries_tags_idx on public.kwento_entries using gin (tags);
create index if not exists kwento_entries_hotspot_idx on public.kwento_entries (hotspot_id) where hotspot_id is not null;
-- getHomeKwento(): the pick per group (text / photo).
create index if not exists kwento_entries_home_idx on public.kwento_entries (kind, published_at desc) where featured_home;

------------------------------------------------------------------------------
-- Consent follows the content (Sig M1)
------------------------------------------------------------------------------
-- Before every update: a consent tick or choice that was given for other content is reset, so a published row then
-- fails its check until the editor confirms again. A fresh tick in the same update (the value changes) or a
-- re-confirmation keeps it: the save action stamps consent_named_at / photo_people_at with now(), and only a stamp
-- later than the stored one counts (Sig O2; null, an older or the same stamp resets).
--   * consent_named → false when credit_name or sign_off changes to a different non-null value, or a photo credit
--     appears that wasn't there before (empty and "Merkado PH", any case, don't count; same as isNamedPhotoCredit()
--     and kwento_photo_credits_have_consent; a non-string credit is compared as its JSON text, so it counts as named).
--   * photo_people → null when photos gains a url that old.photos didn't have.
-- Removing a name or a photo never resets anything (less is shown). SECURITY INVOKER, empty search_path, like
-- set_updated_at() and content_tags_sync().
create or replace function public.kwento_consent_reset()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
	if new.consent_named and old.consent_named
		and not (new.consent_named_at is not null and new.consent_named_at > coalesce(old.consent_named_at, '-infinity'::timestamptz))
		and (
		(new.credit_name is not null and new.credit_name is distinct from old.credit_name)
		or (new.sign_off is not null and new.sign_off is distinct from old.sign_off)
		or (jsonb_typeof(new.photos) = 'array' and exists (
			select 1 from jsonb_array_elements(new.photos) p
			where coalesce(p ->> 'credit', '') !~* '^[ \t\n\r]*(merkado ph)?[ \t\n\r]*$'
				and not exists (
					select 1 from jsonb_array_elements(old.photos) o
					where btrim(coalesce(o ->> 'credit', '')) = btrim(p ->> 'credit')
				)
		))
	) then
		new.consent_named := false;
	end if;

	if new.photo_people is not null and new.photo_people is not distinct from old.photo_people
		and not (new.photo_people_at is not null and new.photo_people_at > coalesce(old.photo_people_at, '-infinity'::timestamptz))
		and jsonb_typeof(new.photos) = 'array' and exists (
			select 1 from jsonb_array_elements(new.photos) p
			where not exists (select 1 from jsonb_array_elements(old.photos) o where o ->> 'url' = p ->> 'url')
		)
	then
		new.photo_people := null;
	end if;

	return new;
end
$$;

revoke all on function public.kwento_consent_reset() from public, anon, authenticated;
grant execute on function public.kwento_consent_reset() to service_role;

------------------------------------------------------------------------------
-- Triggers
------------------------------------------------------------------------------
drop trigger if exists kwento_entries_consent_reset on public.kwento_entries;
create trigger kwento_entries_consent_reset before update on public.kwento_entries for each row execute function public.kwento_consent_reset();
drop trigger if exists kwento_entries_set_updated_at on public.kwento_entries;
create trigger kwento_entries_set_updated_at before update on public.kwento_entries for each row execute function public.set_updated_at();
-- Shared tag list: same spelling everywhere, new names registered in public.tags.
drop trigger if exists kwento_entries_tags_sync on public.kwento_entries;
create trigger kwento_entries_tags_sync before insert or update of tags on public.kwento_entries for each row execute function public.content_tags_sync();

------------------------------------------------------------------------------
-- RLS and grants (Arvid M1: exactly the Bulletin pattern)
------------------------------------------------------------------------------
alter table public.kwento_entries enable row level security;

-- Live = published and publish time reached. Drafts and withdrawn (archived) stories never leave the server.
drop policy if exists "Published stories are publicly readable" on public.kwento_entries;
create policy "Published stories are publicly readable" on public.kwento_entries
	for select to anon, authenticated
	using (status = 'published' and published_at <= now());

revoke all on public.kwento_entries from anon, authenticated;
-- Column-level: everything the site shows. Never: consent_named, consent_named_at, photo_people, photo_people_at,
-- story_people, consent_notes, source_notes, archived_at, created_at (Sig m3).
grant select (
	id, slug, title, body, language, translation, kind, photos, photo_count,
	story_date, date_precision, credit_name, sign_off, hotspot_id, tags,
	sort_order, featured_home, status, published_at, updated_at
) on public.kwento_entries to anon, authenticated;
grant all on public.kwento_entries to service_role;

------------------------------------------------------------------------------
-- Shared tags: kwento_entries joins rename / delete / usage (from 20261125120000_bulletin_items.sql, as live on 2026-12-01)
------------------------------------------------------------------------------
create or replace function public.tag_rename(p_id uuid, p_name text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
	old_name text;
	new_name text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40);
	target uuid;
begin
	new_name := btrim(new_name);
	if new_name = '' then raise exception 'Tag name is required.'; end if;
	select name into old_name from public.tags where id = p_id for update;
	if old_name is null then raise exception 'That tag no longer exists.'; end if;

	select id into target from public.tags where lower(name) = lower(new_name) and id <> p_id;
	if target is null then
		update public.tags set name = new_name where id = p_id;
		target := p_id;
	else
		select name into new_name from public.tags where id = target;
	end if;

	update public.blogs set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.events set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.promotions set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.services set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.portfolios set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.bulletin_items set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];
	update public.kwento_entries set tags = array_replace(tags, old_name, new_name) where tags @> array[old_name];

	if target <> p_id then delete from public.tags where id = p_id; end if;
	return target;
end
$$;

create or replace function public.tag_delete(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
	old_name text;
begin
	select name into old_name from public.tags where id = p_id for update;
	if old_name is null then return; end if;
	update public.blogs set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.events set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.promotions set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.services set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.portfolios set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.bulletin_items set tags = array_remove(tags, old_name) where tags @> array[old_name];
	update public.kwento_entries set tags = array_remove(tags, old_name) where tags @> array[old_name];
	delete from public.tags where id = p_id;
end
$$;

-- Recreated (not replaced): the new count column sits before "total".
drop view if exists public.tag_usage;
create view public.tag_usage
with (security_invoker = on)
as
select u.*, u.blogs + u.events + u.promotions + u.services + u.portfolios + u.bulletin + u.kwento as total
from (
	select
		t.id, t.name, t.created_at, t.updated_at,
		(select count(*) from public.blogs b where b.tags @> array[t.name])::int as blogs,
		(select count(*) from public.events e where e.tags @> array[t.name])::int as events,
		(select count(*) from public.promotions p where p.tags @> array[t.name])::int as promotions,
		(select count(*) from public.services s where s.tags @> array[t.name])::int as services,
		(select count(*) from public.portfolios f where f.tags @> array[t.name])::int as portfolios,
		(select count(*) from public.bulletin_items n where n.tags @> array[t.name])::int as bulletin,
		(select count(*) from public.kwento_entries k where k.tags @> array[t.name])::int as kwento
	from public.tags t
) u;

revoke all on public.tag_usage from anon, authenticated;
grant select on public.tag_usage to service_role;
-- Sig m10: the view is read-only; drop the extra rights the postgres default privileges give service_role.
revoke insert, update, delete, truncate, references, trigger on public.tag_usage from service_role;
revoke all on function public.tag_rename(uuid, text), public.tag_delete(uuid) from public, anon, authenticated;
grant execute on function public.tag_rename(uuid, text), public.tag_delete(uuid) to service_role;

commit;

notify pgrst, 'reload schema';
