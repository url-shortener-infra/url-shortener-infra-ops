USE url_shortener;

CREATE TABLE IF NOT EXISTS urls (
  short_code TEXT PRIMARY KEY,
  original_url TEXT,
  created_at TIMESTAMP,
  expires_at TIMESTAMP
) WITH comment = 'Tabela principal de URLs encurtadas';