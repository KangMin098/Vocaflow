select conname, pg_get_constraintdef(oid) def from pg_constraint where conrelid='public.dictionary_kid_core'::regclass
