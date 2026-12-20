function urlVar(
  name: keyof ImportMetaEnv,
  protocols: readonly string[],
): string {
  const raw = import.meta.env[name];
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(`${name} must be a URL, got "${raw}". Set it in app/.env.`);
  }
  if (!protocols.includes(url.protocol)) {
    throw new Error(
      `${name} must use ${protocols.join(" or ")}, got "${raw}".`,
    );
  }
  return raw.replace(/\/+$/, "");
}

export const config = {
  rpcUrl: urlVar("VITE_RPC_URL", ["https:", "http:"]),
  erRpcUrl: urlVar("VITE_ER_RPC_URL", ["https:", "http:"]),
  erWsUrl: urlVar("VITE_ER_WS_URL", ["wss:", "ws:"]),
  workerUrl: urlVar("VITE_WORKER_URL", ["https:", "http:"]),
  repoUrl: urlVar("VITE_REPO_URL", ["https:"]),
};
