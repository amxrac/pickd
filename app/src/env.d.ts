interface ImportMetaEnv {
  readonly VITE_RPC_URL: string;
  readonly VITE_ER_RPC_URL: string;
  readonly VITE_ER_WS_URL: string;
  readonly VITE_WORKER_URL: string;
  readonly VITE_REPO_URL: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
