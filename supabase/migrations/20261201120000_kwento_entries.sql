-- Kwentong Sari-Sari (spec v3, local/kwentong-sari-sari-spec.md §7; Arvid's review M1–M3, m1, m5, m6, m12).
-- DRAFT (Bea, 2026-12-01): not applied. Needs Sig's review (and Dana's for the consent/retention part), then Kay's OK,
-- staging first.
--
-- An archive of short stories from the Merkado PH shop at Torslanda torg: one-liners, counter notes and photo stories,
-- one table. `kind` (oneliner | note | photo) is stored and written by the save action from kwentoKind() in
-- src/lib/kwento-shared.ts (the 25/150-word rule is app-side); the DB only checks that it agrees with the photos.
--
-- Public reads use column-level grants, exactly as Bulletin (Arvid M1): the consent and source columns, author_id and
-- archived_at are never readable with the public key, and columns added later stay private until granted. Public
-- loaders must therefore list their columns (no select("*")). No insert/update/delete policies: admin writes go
-- through the service role after requireAdmin().
--
-- Consent is enforced here too (Arvid M3): a published named credit needs consent_named, and a published photo story
-- needs the photo_people attestation. Retention (Kay #9): the housekeeping cron clears consent_notes, source_notes and
-- credit_name 24 months after archived_at (src/lib/maintenance.ts, not part of this migration).
--
-- Additive: one new table, plus kwento_entries added to the shared-tag functions and the tag_usage view
-- (copied from 20261125120000_bulletin_items.sql; compared with the live DB on 2026-12-01: identical).
-- Relies on public.set_updated_at() and public.content_tags_sync(). Safe to run twice (if not exists / or replace /
-- drop … if exists); the table's checks are only created with the table.
--
-- Rollback (needs Kay's OK and an export first once real stories exist; delete the R2 prefix kwento/ separately):
--   begin;
--   drop table if exists public.kwento_entries;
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
	photo_people text check (photo_people in ('none', 'consented')),
	consent_notes text check (char_length(consent_notes) <= 1000),
	source_notes text check (char_length(source_notes) <= 1000),
	author_id uuid references auth.users (id) on delete set null,

	created_at timestamptz not null default now(),
	updated_at timestamptz not null default now(),

	constraint kwento_entries_published_has_time check (status <> 'published' or published_at is not null),
	constraint kwento_entries_archived_has_time check (status <> 'archived' or archived_at is not null),
	constraint kwento_entries_published_has_body check (status <> 'published' or body ~ '\S'),
	-- The card follows the content (spec §2): photo stories have photos, text stories have none.
	constraint kwento_entries_kind_matches_photos check ((kind = 'photo') = (jsonb_array_length(photos) > 0)),
	constraint kwento_entries_date_precision check ((date_precision = 'none') = (story_date is null)),
	constraint kwento_entries_date_normalised check (
		(date_precision <> 'month' or extract(day from story_date) = 1)
		and (date_precision <> 'year' or (extract(month from story_date) = 1 and extract(day from story_date) = 1))
	),
	-- Consent (Arvid M3, spec §9). Drafts may be incomplete.
	constraint kwento_named_has_consent check (status <> 'published' or credit_name is null or consent_named),
	constraint kwento_photos_have_attestation check (status <> 'published' or jsonb_array_length(photos) = 0 or photo_people is not null)
);

comment on table public.kwento_entries is 'Kwentong Sari-Sari: short stories from the Merkado PH shop (one-liners, counter notes, photo stories).';
comment on column public.kwento_entries.kind is 'oneliner | note | photo, written by the save action from kwentoKind(); the editor never sends it.';
comment on column public.kwento_entries.credit_name is 'Shown as the credit; null = "a suki". Published only with consent_named. Cleared 24 months after withdrawal.';
comment on column public.kwento_entries.consent_named is 'Private. The named person agreed to be named (proof in Kay''s Drive).';
comment on column public.kwento_entries.photo_people is 'Private. none = no recognisable people; consented = everyone recognisable agreed (a guardian for children).';
comment on column public.kwento_entries.consent_notes is 'Private. No contact details, no children''s names. Cleared 24 months after withdrawal.';
comment on column public.kwento_entries.source_notes is 'Private. Cleared 24 months after withdrawal.';
comment on column public.kwento_entries.hotspot_id is 'Links the story to an /our-story hotspot (ids in src/lib/our-story-content.ts).';

-- Indexes for the real queries (Arvid m12). Small on purpose at this row count.
create index if not exists kwento_entries_wall_idx on public.kwento_entries (sort_order desc, published_at desc) where status = 'published';
create index if not exists kwento_entries_kind_idx on public.kwento_entries (kind, sort_order desc, published_at desc) where status = 'published';
create index if not exists kwento_entries_tags_idx on public.kwento_entries using gin (tags);
create index if not exists kwento_entries_hotspot_idx on public.kwento_entries (hotspot_id) where hotspot_id is not null;
-- getHomeKwento(): the pick per group (text / photo).
create index if not exists kwento_entries_home_idx on public.kwento_entries (kind, published_at desc) where featured_home;

------------------------------------------------------------------------------
-- Triggers
------------------------------------------------------------------------------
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
-- Column-level: everything the site shows. Never: consent_named, photo_people, consent_notes, source_notes,
-- author_id, archived_at.
grant select (
	id, slug, title, body, language, translation, kind, photos,
	story_date, date_precision, credit_name, sign_off, hotspot_id, tags,
	sort_order, featured_home, status, published_at, created_at, updated_at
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
revoke all on function public.tag_rename(uuid, text), public.tag_delete(uuid) from public, anon, authenticated;
grant execute on function public.tag_rename(uuid, text), public.tag_delete(uuid) to service_role;

commit;

notify pgrst, 'reload schema';
