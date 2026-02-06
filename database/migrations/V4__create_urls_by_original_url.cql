USE url_shortener;

CREATE TABLE IF NOT EXISTS urls_by_original (
  original_url TEXT PRIMARY KEY,
  short_code TEXT
) WITH comment = 'Tabela espelho para evitar duplicidade de URLs sem usar índices';