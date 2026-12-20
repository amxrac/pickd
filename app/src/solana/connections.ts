import { Connection } from "@solana/web3.js";
import { config } from "../config";

export const baseConnection = new Connection(config.rpcUrl, "confirmed");

export const erConnection = new Connection(config.erRpcUrl, {
  commitment: "confirmed",
  wsEndpoint: config.erWsUrl,
});
