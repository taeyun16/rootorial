import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  // The second group is the chapter specs: they read unpublished lessons through the content-preview server (3101), so they
  // need no Clerk login (e2e/helpers.ts previewAddress). With E2E_ADMIN_EMAIL they still run through the real sign-in.
  testMatch: ["lab-layout.spec.ts", "notebook-guidance.spec.ts", "first-actions.spec.ts", "learning-flow.spec.ts", "linux-curriculum.spec.ts", "local-learning.spec.ts", "ui-improvements.spec.ts", "visual-legibility.spec.ts", "figure-first-labs.spec.ts", "optimization-trace.spec.ts", "formula-explorers.spec.ts", "vector-fallback.spec.ts", "learning-path.spec.ts", "reading-resume.spec.ts", "foundation-path.spec.ts", "learning-audit-improvements.spec.ts", "subnet-keyboard.spec.ts", "focus-recovery.spec.ts", "initial-chapter-fragment.spec.ts", "linux-result-provenance.spec.ts", "route-evidence-alignment.spec.ts", "network-future-evidence.spec.ts", "linux-experiment.spec.ts", "kernel-labs.spec.ts",
    "infrastructure-availability-failure-domains.spec.ts", "infrastructure-egress-nat.spec.ts", "infrastructure-namespace-platform.spec.ts", "infrastructure-network-namespaces.spec.ts", "infrastructure-network-observability-capacity.spec.ts", "infrastructure-network-policy.spec.ts", "infrastructure-service-discovery.spec.ts", "infrastructure-veth-routing.spec.ts", "linux-assembly.spec.ts", "linux-boot.spec.ts", "linux-memory.spec.ts", "linux-networking-chapter-routes.spec.ts", "linux-networking-interfaces.spec.ts", "linux-networking.spec.ts", "linux-permissions.spec.ts", "linux-processes.spec.ts", "linux-storage.spec.ts",
    "attention.spec.ts", "embeddings.spec.ts", "mini-transformer.spec.ts", "neural-networks.spec.ts", "optimization.spec.ts", "self-attention.spec.ts", "sequences.spec.ts", "training.spec.ts", "transformer-block.spec.ts", "chapter-hydration.spec.ts"],
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  // On CI the github reporter turns each failure into an annotation on the check, readable without the log or the artifact.
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://localhost:3100", actionTimeout: 15_000, trace: "retain-on-failure", screenshot: "only-on-failure" },
  webServer: [
    { command: "node node_modules/vite/bin/vite.js dev --port 3100 --mode e2e-anonymous", url: "http://localhost:3100", timeout: 120_000, reuseExistingServer: false,
      env: { CLOUDFLARE_ENV: "e2e", CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: "" } },
    { command: "node node_modules/vite/bin/vite.js dev --port 3101 --mode content-preview", url: "http://localhost:3101/admin/preview/curricula/", timeout: 120_000, reuseExistingServer: false,
      env: { CLOUDFLARE_ENV: "e2e", CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: "" } },
  ],
  projects: [{ name: "anonymous-chromium", use: { ...devices["Desktop Chrome"] } }],
});
