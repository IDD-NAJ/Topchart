import nextJest from 'next/jest.js'

const createConfig = nextJest({ dir: "./" });

export default async () => {
  const base = await createConfig({
    moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1", "^server-only$": "<rootDir>/scripts/test-server-only.cjs" },
  })();
  return {
    projects: [
      { ...base, displayName: "server", testEnvironment: "node", testMatch: ["<rootDir>/src/**/*.test.ts"] },
      { ...base, displayName: "ui", testEnvironment: "jsdom", setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"], testMatch: ["<rootDir>/src/**/*.test.tsx"] },
    ],
  };
};
