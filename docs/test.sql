select
 column_name,
 data_type,
 column_default
from
 information_schema.columns
where
 table_name in
 (
 'cell',
 'island'
 )
and
 column_name in
 (
 'seeded',
 'radius',
 'generation_version'
 )
order by
 table_name,
 ordinal_position;