select extname, extversion from pg_extension where extname = 'vector';
select indexname, indexdef from pg_indexes where tablename = 'kb_chunks';