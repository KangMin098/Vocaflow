-- supabase/migrations/20261206190000_lcp_book_minimum_word_count.sql
-- New publication only. Published books are grandfathered, and no rows are changed here.
CREATE FUNCTION public.lb_publish_minimum_words()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $minimum$
BEGIN
  IF NEW.status IS DISTINCT FROM 'published' THEN
    RETURN NEW;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'published' THEN
    RETURN NEW;
  END IF;
  IF NEW.word_count >= 3000 THEN
    RETURN NEW;
  END IF;
  IF NEW.source IN ('storyweaver', 'gdl', 'book_dash', 'bloom', 'lets_read', 'african_storybook')
    AND NEW.word_count > 0
    AND (CASE WHEN jsonb_typeof(NEW.illustrations) = 'array'
             THEN jsonb_array_length(NEW.illustrations) > 0 ELSE false END) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Book % publication blocked: text books require at least 3000 measured body words', NEW.id
    USING ERRCODE = 'check_violation';
END;
$minimum$;

CREATE TRIGGER trg_lb_publish_minimum_words
BEFORE INSERT OR UPDATE OF status ON public.library_books
FOR EACH ROW
EXECUTE FUNCTION public.lb_publish_minimum_words();
