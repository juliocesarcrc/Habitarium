-- Rewrite species references only. Preserve genes, names, IDs and array order.
CREATE FUNCTION pg_temp.rename_species(item jsonb, field text DEFAULT '')
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
  names CONSTANT jsonb := '{
  "lumifox": "Lumifox",
  "mossling": "Musguito",
  "aquafin": "Aquafin",
  "embercub": "Brasecub",
  "crystowl": "Cristalume",
  "amethyst": "Ametilo",
  "starwhisp": "Estelisco",
  "cargol": "Cargol",
  "bronzim": "Bronzim",
  "brotim": "Brotim",
  "folina": "Folina",
  "trevol": "Trevol",
  "azurim": "Azurim",
  "zafiro": "Zafiro",
  "marol": "Marol",
  "violeta": "Violeta",
  "noctis": "Noctis",
  "nebul": "Nebul",
  "solario": "Solario",
  "aurora": "Aurora",
  "bjorn": "Bjorn",
  "aureol": "Aureol",
  "folhacero": "Folhacero"
}'::jsonb;
  result jsonb := item;
  child record;
BEGIN
  CASE jsonb_typeof(item)
    WHEN 'array' THEN
      SELECT coalesce(jsonb_agg(pg_temp.rename_species(value, field) ORDER BY ord), '[]'::jsonb)
        INTO result FROM jsonb_array_elements(item) WITH ORDINALITY AS a(value, ord);
    WHEN 'object' THEN
      FOR child IN SELECT key, value FROM jsonb_each(item)
        WHERE key IN ('creatures','eggs','nests','egg','origin','progress','species','parentSpecies','discoveries')
      LOOP
        result := jsonb_set(result, ARRAY[child.key], pg_temp.rename_species(child.value, child.key));
      END LOOP;
    WHEN 'string' THEN
      IF field IN ('species','parentSpecies','discoveries') THEN
        result := coalesce(names -> (item #>> '{}'), item);
      END IF;
    ELSE NULL;
  END CASE;
  RETURN result;
END $$;

WITH converted AS MATERIALIZED (
  SELECT id, pg_temp.rename_species(state) AS state FROM colonies FOR UPDATE
)
UPDATE colonies AS c SET state = converted.state, revision = c.revision + 1
FROM converted WHERE c.id = converted.id AND c.state IS DISTINCT FROM converted.state;

DROP FUNCTION pg_temp.rename_species(jsonb,text);
