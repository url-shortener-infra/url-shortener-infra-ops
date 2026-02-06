CREATE KEYSPACE IF NOT EXISTS infra_metadata 
WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1};

CREATE TABLE IF NOT EXISTS infra_metadata.schema_migrations (
    script_name TEXT PRIMARY KEY,
    executed_at TIMESTAMP
);