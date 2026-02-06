# URL Shortener - Infraestrutura e Operacoes

Repositorio dedicado a infraestrutura, orquestracao e operacoes do sistema de encurtamento de URLs.

## Proposito

Este repositorio centraliza todos os recursos de infraestrutura, mantendo os microsservicos **independentes** e sem conhecimento de como sao implantados.

## Estrutura

```
url-shortener-infra/
├── repo-url-shortener-api-gateway/
├── repo-url-shortener-service/
├── repo-url-redirect-service/
├── repo-url-shortener-docs/
└── repo-url-shortener-infra-ops/
│    ├── docker-compose.yml
│    ├── database/                       <-- A inteligência de dados mora aqui
│    │   └── cassandra/
│    │       └── migrations/             <-- V1, V2, V3...
│    ├── scripts/                        <-- Apenas automação e utilitários
│    │   └── backup-manual.sh
│    └── k6/                             <-- Testes de carga
└── README.md
```

## Quick Start

### 1. Subir toda a infraestrutura

```bash
cd repo-url-shortener-infra-ops
docker compose up -d
```

### 2. Verificar status dos servicos

```bash
docker compose ps
```

Esperado:

```
NAME                          STATUS
url-shortener-cassandra       Up (healthy)
url-shortener-cassandra-init  Exited (0)
url-shortener-redis           Up (healthy)
url-shortener-service         Up
url-redirect-service          Up
url-shortener-api-gateway     Up
```

### 3. Testar conectividade

```bash
curl http://localhost:3000/health
```

### 4. Parar todos os servicos

```bash
docker compose down
```

### 5. Limpar volumes (dados)

```bash
docker compose down -v
```

## Servicos

| Servico           | Container                 | Porta | Descricao        |
| ----------------- | ------------------------- | ----- | ---------------- |
| Cassandra         | url-shortener-cassandra   | 9042  | Banco de dados   |
| Redis             | url-shortener-redis       | 6379  | Cache e Streams  |
| API Gateway       | url-shortener-api-gateway | 3000  | Ponto de entrada |
| Shortener Service | url-shortener-service     | 3001  | Escrita          |
| Redirect Service  | url-redirect-service      | 3002  | Leitura          |

## Testes de Carga

### Executar stress test

```bash
# Instalar k6 (se necessario)
# Ubuntu: sudo apt install k6
# macOS: brew install k6

# Executar teste
k6 run k6/stress-test-tcc.js

# Executar teste para acompanhar
# http://127.0.0.1:5665
k6 run --out web-dashboard k6/stress-test-tcc.js
```

### Parametros do teste

| Fase        | Duracao | VUs  | Descricao    |
| ----------- | ------- | ---- | ------------ |
| Aquecimento | 30s     | 100  | Warm-up      |
| Moderada    | 1m      | 200  | Carga normal |
| Alta        | 1m      | 400  | Carga alta   |
| Muito Alta  | 1m      | 600  | Estresse     |
| Extrema     | 1m      | 800  | Limite       |
| Pico        | 1m      | 1000 | Ruptura      |
| Recuperacao | 30s     | 200  | Cool-down    |

## Logs

```bash
# Todos os servicos
docker compose logs -f

# Servico especifico
docker compose logs -f api-gateway
docker compose logs -f url-shortener-service
docker compose logs -f url-redirect-service
```

## Monitoramento

```bash
# Uso de recursos
docker stats

# Verificar Redis Streams
docker exec -it url-shortener-redis redis-cli XINFO STREAM url.events
```

## Variaveis de Ambiente

Configuracoes podem ser alteradas no `docker compose.yml`:

### API Gateway

- `RATE_LIMIT_GLOBAL` - Limite global de requisicoes/min
- `RATE_LIMIT_CREATE` - Limite para criacao de URLs
- `RATE_LIMIT_REDIRECT` - Limite para redirecionamentos

### Shortener Service

- `ID_GENERATOR_STRATEGY` - Estrategia de geracao (sqids/base62)
- `SQIDS_MIN_LENGTH` - Tamanho minimo do codigo

### Redirect Service

- `CACHE_TTL` - Tempo de vida do cache (segundos)

## Troubleshooting

### Cassandra demora para iniciar

```bash
# Aguardar logs do init
docker compose logs -f cassandra-init
```

### Servicos nao conectam ao Cassandra

```bash
# Reiniciar apos Cassandra estar healthy
docker compose restart url-shortener-service url-redirect-service
```

### Limpar e reiniciar do zero

```bash
docker compose down -v
docker compose up -d
```
