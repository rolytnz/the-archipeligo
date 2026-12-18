select
 'create database "the-archipeligo"'
where not exists
(
 select
 1
 from pg_database
 where
 datname = 'the-archipeligo'
)
\gexec
\c the-archipeligo

drop table if exists game_travel cascade;
drop function if exists prune_game_travel();
drop table if exists game cascade;
drop table if exists island_feature cascade;
drop table if exists island cascade;
drop table if exists planet_view cascade;
drop table if exists planet_mesh cascade;
drop table if exists cell cascade;
drop table if exists region cascade;
drop table if exists planet cascade;
drop table if exists player_profile cascade;

create table player_profile
(
 id varchar
 primary key,
 display_name varchar
 not null,
 language varchar
 not null
 default 'en',
 contacts jsonb
 not null
 default '[]'::jsonb,
 expedition_planet_ids jsonb
 not null
 default '[]'::jsonb,
 created_at timestamptz
 not null
 default now()
);

create table planet
(
 id varchar
 primary key,
 name varchar
 not null,
 seed varchar
 not null,
 radius_km double precision
 not null,
 subdivisions integer
 not null,
 region_count integer
 not null,
 created_at timestamptz
 not null
 default now()
);

create table region
(
 planet_id varchar
 not null,
 id integer
 not null,
 name varchar
 not null,
 seed varchar
 not null,
 bearing double precision
 not null,
 elevation double precision
 not null,
 temperature double precision
 not null,
 moisture double precision
 not null,
 volcanism double precision
 not null,
 island_density double precision
 not null,
 ancient_activity double precision
 not null,
 anomaly_activity double precision
 not null,
 primary key
 (
 planet_id,
 id
 ),
 check
 (
 id >= 0
 and
 id <= 255
 ),
 foreign key
 (
 planet_id
 )
 references planet
 (
 id
 )
 on delete cascade
);

create table cell
(
 planet_id varchar
 not null,
 id integer
 not null,
 region_id integer
 not null,
 seeded boolean
 not null
 default false,
 bearing double precision
 not null,
 elevation double precision
 not null,
 neighbor_1 integer
 not null,
 neighbor_2 integer
 not null,
 neighbor_3 integer
 not null,
 neighbor_4 integer
 not null,
 neighbor_5 integer
 not null,
 neighbor_6 integer
 not null,
 primary key
 (
 planet_id,
 id
 ),
 foreign key
 (
 planet_id,
 region_id
 )
 references region
 (
 planet_id,
 id
 )
 on delete cascade
);

create index ix_cell_region
on cell
(
 planet_id,
 region_id
);

create table island
(
 planet_id varchar
 not null,
 id varchar
 not null,
 cell_id integer
 not null,
 name varchar
 not null,
 seedname varchar
 not null,
 geocode varchar(5)
 not null,
 seed varchar
 not null,
 bearing double precision
 not null,
 elevation double precision
 not null,
 radius double precision
 not null,
 generation_version integer
 not null
 default 1,
 primary key
 (
 planet_id,
 id
 ),
 foreign key
 (
 planet_id,
 cell_id
 )
 references cell
 (
 planet_id,
 id
 )
 on delete cascade,
 check
 (
 bearing >= 0
 and
 bearing < 360
 ),
 check
 (
 elevation >= -90
 and
 elevation <= 90
 ),
check
 (
 radius > 0
 ),
 check
 (
 generation_version >= 1
 ),
 check
 (
 geocode ~ '^[A-Z0-9]{5}$'
 )
);

create index ix_island_cell
on island
(
 planet_id,
 cell_id
);

create unique index ux_island_seed
on island
(
 planet_id,
 seed
);

create table island_feature
(
 planet_id varchar
 not null,
 island_id varchar
 not null,
 id varchar
 not null,
 definition_id varchar
 not null,
 kind varchar
 not null,
 origin varchar
 not null,
 seed varchar
 not null,
 east_meters double precision
 not null,
 north_meters double precision
 not null,
 height_offset_meters double precision
 not null
 default 0,
 heading double precision
 not null
 default 0,
 created_by_player_id varchar,
 state jsonb
 not null
 default '{}'::jsonb,
 created_at timestamptz
 not null
 default now(),
 updated_at timestamptz
 not null
 default now(),
 primary key
 (
 planet_id,
 island_id,
 id
 ),
 foreign key
 (
 planet_id,
 island_id
 )
 references island
 (
 planet_id,
 id
 )
 on delete cascade,
 foreign key
 (
 created_by_player_id
 )
 references player_profile
 (
 id
 )
 on delete set null,
 check
 (
 heading >= 0
 and
 heading < 360
 )
);

create index ix_island_feature_island
on island_feature
(
 planet_id,
 island_id
);

create index ix_island_feature_kind
on island_feature
(
 planet_id,
 island_id,
 kind
);

create index ix_island_feature_creator
on island_feature
(
 created_by_player_id
)
where
 created_by_player_id is not null;

create table planet_mesh
(
 planet_id varchar
 primary key,
 vertices bytea
 not null,
 indices bytea
 not null,
 neighbors bytea
 not null,
 foreign key
 (
 planet_id
 )
 references planet
 (
 id
 )
 on delete cascade
);

create table planet_view
(
 planet_id varchar
 primary key,
 vertices bytea
 not null,
 indices bytea
 not null,
 vertex_region_ids bytea
 not null,
 foreign key
 (
 planet_id
 )
 references planet
 (
 id
 )
 on delete cascade
);

create table game
(
 planet_id varchar
 not null,
 player_id varchar
 not null,
 player_bearing double precision
 not null,
 player_elevation double precision
 not null,
 player_heading double precision
 not null
 default 0,
 current_cell_id integer
 not null,
 carrier_loadout bytea
 not null,
 explored_cells bytea
 not null,
 created_at timestamptz
 not null
 default now(),
 updated_at timestamptz
 not null
 default now(),
 primary key
 (
 planet_id,
 player_id
 ),
 foreign key
 (
 planet_id
 )
 references planet
 (
 id
 )
 on delete cascade,
 foreign key
 (
 planet_id,
 current_cell_id
 )
 references cell
 (
 planet_id,
 id
 ),
 check
 (
 player_heading >= 0
 and
 player_heading < 360
 )
);

create table game_travel
(
 sequence_id bigint
 generated always as identity
 primary key,
 planet_id varchar
 not null,
 player_id varchar
 not null,
 cell_id integer
 not null,
 visited_at timestamptz
 not null
 default now(),
 foreign key
 (
 planet_id,
 player_id
 )
 references game
 (
 planet_id,
 player_id
 )
 on delete cascade,
 foreign key
 (
 planet_id,
 cell_id
 )
 references cell
 (
 planet_id,
 id
 )
 on delete cascade
);

create index ix_game_travel_history
on game_travel
(
 planet_id,
 player_id,
 sequence_id desc
);

create or replace function prune_game_travel()
returns trigger
language plpgsql
as
$$
declare
 max_history constant integer := 1000;
begin
 delete
 from game_travel
 where sequence_id in
 (
 select
 sequence_id
 from game_travel
 where
 planet_id =
 new.planet_id
 and
 player_id =
 new.player_id
 order by
 sequence_id desc
 offset
 max_history
 );
 return new;
end;
$$;

create trigger game_travel_prune
after insert
on game_travel
for each row
execute function prune_game_travel();

insert into player_profile
(
 id,
 display_name,
 language,
 contacts,
 expedition_planet_ids
)
values
(
 'default',
 'Player',
 'en',
 '[]'::jsonb,
 '[]'::jsonb
);
