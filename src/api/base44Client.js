// On Base44 platform, the real client is injected at globalThis.__B44_DB__
// Locally, fall back to a mock that returns empty data
const realClient = typeof globalThis !== 'undefined' && globalThis.__B44_DB__;

const mockClient = {
  auth: {
    isAuthenticated: async () => false,
    me: async () => null,
    logout: () => {},
    redirectToLogin: () => {},
    loginWithRedirect: () => {},
    updateMe: async () => ({}),
  },
  entities: new Proxy({}, {
    get: () => new Proxy({}, {
      get: () => async () => [],
    }),
  }),
  integrations: {
    Core: {
      UploadFile: async () => ({ file_url: '' }),
    },
  },
  functions: new Proxy({}, {
    get: () => async () => ({}),
  }),
  agents: new Proxy({}, {
    get: () => async () => ({}),
  }),
};

export const db = realClient || mockClient;
export const base44 = db;
export default db;
