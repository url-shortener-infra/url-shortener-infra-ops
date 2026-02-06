USE url_shortener;

CREATE TABLE IF NOT EXISTS url_clicks (
  short_code TEXT PRIMARY KEY,
  click_count COUNTER
) WITH comment = 'Contadores de cliques por código';