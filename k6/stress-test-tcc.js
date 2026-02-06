import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Counter } from "k6/metrics";

http.setResponseCallback(http.expectedStatuses({ min: 200, max: 399 }));

const createDuration = new Trend("create_duration", true);
const accessDuration = new Trend("access_duration", true);
const viralAccessDuration = new Trend("viral_access_duration", true);
const errorCount = new Counter("errors");

const BASE_URL = __ENV.BASE_URL || "http://localhost:3000";

export const options = {
  stages: [
    { duration: "30s", target: 100 },
    { duration: "1m", target: 200 },
    { duration: "1m", target: 400 },
    { duration: "1m", target: 600 },
    { duration: "1m", target: 800 },
    { duration: "1m", target: 1000 },
    { duration: "30s", target: 200 },
    { duration: "30s", target: 0 },
  ],

  thresholds: {
    http_req_duration: ["p(95)<1000"],
    http_req_failed: ["rate<0.10"],
    errors: ["count<1000"],
    create_duration: ["p(95)<2000", "avg<1000"],
    access_duration: ["p(95)<500", "avg<200"],
    viral_access_duration: ["p(95)<100", "avg<50"],
  },

  noConnectionReuse: false,
  userAgent: "K6-StressTest-TCC/1.0",
};

function generateRandomUrl() {
  const domains = ["exemplo", "teste", "site", "pagina", "blog", "loja", "app"];
  const tlds = ["com", "com.br", "org", "net", "io"];
  const paths = ["artigo", "produto", "post", "pagina", "item", "categoria"];

  const domain = domains[Math.floor(Math.random() * domains.length)];
  const tld = tlds[Math.floor(Math.random() * tlds.length)];
  const path = paths[Math.floor(Math.random() * paths.length)];
  const id = Math.floor(Math.random() * 100000);

  return `https://www.${domain}.${tld}/${path}/${id}`;
}

export default function () {
  const headers = { "Content-Type": "application/json" };
  const originalUrl = generateRandomUrl();
  const createResponse = http.post(
    `${BASE_URL}/v1/shorten`,
    JSON.stringify({ url: originalUrl }),
    {
      headers,
      tags: { name: "CreateURL" },
    },
  );

  createDuration.add(createResponse.timings.duration);

  let shortCode = null;
  const createCheck = check(createResponse, {
    "POST 201": (r) => r.status === 201,
    "Tem shortCode": (r) => {
      try {
        const res = r.json();
        shortCode = res.data.shortCode;
        return !!shortCode;
      } catch (e) {
        return false;
      }
    },
  });

  if (!createCheck) {
    errorCount.add(1);
    return;
  }

  sleep(0.1);

  const accessResponse = http.get(`${BASE_URL}/${shortCode}`, {
    redirects: 0,
    tags: { name: "AccessURL" },
  });

  accessDuration.add(accessResponse.timings.duration);
  if (!check(accessResponse, { "GET 302": (r) => r.status === 302 })) {
    errorCount.add(1);
  }

  sleep(0.05);

  for (let i = 0; i < 2; i++) {
    const viralResponse = http.get(`${BASE_URL}/${shortCode}`, {
      redirects: 0,
      tags: { name: "ViralURL" },
    });

    viralAccessDuration.add(viralResponse.timings.duration);
    if (!check(viralResponse, { "Viral 302": (r) => r.status === 302 })) {
      errorCount.add(1);
    }
    sleep(0.02);
  }

  sleep(0.3);
}

export function setup() {
  console.log("=".repeat(60));
  console.log("TCC - STRESS TEST: URL SHORTENER MICROSERVICES");
  console.log("=".repeat(60));
  console.log(`Base URL: ${BASE_URL}`);
  console.log("Estrategia: Ramp-up agressivo ate 1000 VUs");
  console.log("Objetivo: Encontrar ponto de ruptura e provar desacoplamento");
  console.log("=".repeat(60));

  const healthCheck = http.get(`${BASE_URL}/health`);
  if (healthCheck.status !== 200) {
    console.warn(
      "AVISO: Health check falhou. Verifique se os servicos estao rodando.",
    );
  } else {
    console.log("Health check: OK");
  }

  return { startTime: Date.now() };
}

export function teardown(data) {
  const duration = (Date.now() - data.startTime) / 1000;
  console.log("=".repeat(60));
  console.log("TESTE FINALIZADO");
  console.log(`Duracao total: ${duration.toFixed(2)} segundos`);
  console.log("=".repeat(60));
  console.log("");
  console.log("METRICAS IMPORTANTES PARA O TCC:");
  console.log("- create_duration: Tempo de escrita (POST /v1/shorten)");
  console.log(
    "- access_duration: Tempo de leitura (GET /:code) - primeiro acesso",
  );
  console.log(
    "- viral_access_duration: Tempo de cache hit (acessos repetidos)",
  );
  console.log("");
  console.log("ANALISE ESPERADA:");
  console.log(
    "- access_duration deve permanecer baixo mesmo quando create_duration sobe",
  );
  console.log(
    "- viral_access_duration deve ser muito menor que access_duration (cache)",
  );
  console.log("- Isso comprova o desacoplamento dos microsservicos");
  console.log("=".repeat(60));
}

export function handleSummary(data) {
  const now = new Date().toISOString().replace(/[:.]/g, "-");
  const reportName = `summary-${now}.json`;
  return {
    stdout: textSummary(data, { indent: " ", enableColors: true }),
    [reportName]: JSON.stringify(data),
  };
}

function textSummary(data) {
  const lines = [];

  lines.push("");
  lines.push("=".repeat(70));
  lines.push("                    RELATORIO DE STRESS TEST - TCC");
  lines.push("=".repeat(70));
  lines.push("");

  if (data.metrics) {
    lines.push("METRICAS DE DESACOPLAMENTO (Prova do TCC):");
    lines.push("-".repeat(70));

    if (data.metrics.create_duration) {
      const m = data.metrics.create_duration;
      lines.push(`  create_duration (Escrita):`);
      lines.push(
        `    avg: ${m.values.avg?.toFixed(2) || "N/A"}ms | p95: ${m.values["p(95)"]?.toFixed(2) || "N/A"}ms | max: ${m.values.max?.toFixed(2) || "N/A"}ms`,
      );
    }

    if (data.metrics.access_duration) {
      const m = data.metrics.access_duration;
      lines.push(`  access_duration (Leitura):`);
      lines.push(
        `    avg: ${m.values.avg?.toFixed(2) || "N/A"}ms | p95: ${m.values["p(95)"]?.toFixed(2) || "N/A"}ms | max: ${m.values.max?.toFixed(2) || "N/A"}ms`,
      );
    }

    if (data.metrics.viral_access_duration) {
      const m = data.metrics.viral_access_duration;
      lines.push(`  viral_access_duration (Cache Hit):`);
      lines.push(
        `    avg: ${m.values.avg?.toFixed(2) || "N/A"}ms | p95: ${m.values["p(95)"]?.toFixed(2) || "N/A"}ms | max: ${m.values.max?.toFixed(2) || "N/A"}ms`,
      );
    }

    lines.push("");
    lines.push("THRESHOLDS:");
    lines.push("-".repeat(70));

    for (const [name, threshold] of Object.entries(data.metrics)) {
      if (threshold.thresholds) {
        for (const [key, result] of Object.entries(threshold.thresholds)) {
          const status = result.ok ? "PASSOU" : "FALHOU";
          const icon = result.ok ? "[OK]" : "[X]";
          lines.push(`  ${icon} ${name}: ${key} - ${status}`);
        }
      }
    }
  }

  lines.push("");
  lines.push("=".repeat(70));

  return lines.join("\n");
}
