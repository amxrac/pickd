import { WalletSignTransactionError } from "@solana/wallet-adapter-base";
import { SendTransactionError } from "@solana/web3.js";
import idl from "@shared/idl/pickd.json";

export type TxFailure =
  | { kind: "cancelled" }
  | { kind: "no-sol" }
  | { kind: "program"; name: string }
  | { kind: "unknown" };

const PICKD_ID = idl.address;
const PICKD_ERRORS = new Map(idl.errors.map((e) => [e.code, e.name]));

export class TxFailedError extends Error {
  readonly err: unknown;
  constructor(signature: string, err: unknown) {
    super(`Transaction ${signature} failed: ${JSON.stringify(err)}`);
    this.err = err;
  }
}

function anchorErrorFrom(
  logs: string[],
): { program: string; name: string } | null {
  const stack: string[] = [];
  for (const line of logs) {
    const invoke = /^Program (\w+) invoke \[\d+\]/.exec(line);
    if (invoke) {
      stack.push(invoke[1]);
      continue;
    }
    if (/^Program \w+ (success|failed)/.test(line)) {
      if (!/failed/.test(line)) stack.pop();
      continue;
    }
    const code = /Error Code: (\w+)\./.exec(line);
    if (code && stack.length)
      return { program: stack[stack.length - 1], name: code[1] };
  }
  return null;
}

export function classifyTxError(error: unknown, pickdIx: number): TxFailure {
  if (error instanceof WalletSignTransactionError) return { kind: "cancelled" };

  if (error instanceof SendTransactionError) {
    const logs = error.logs ?? [];
    const anchor = anchorErrorFrom(logs);
    if (
      anchor &&
      anchor.program === PICKD_ID &&
      [...PICKD_ERRORS.values()].includes(anchor.name)
    ) {
      return { kind: "program", name: anchor.name };
    }
    if (
      /insufficient lamports|no record of a prior credit/i.test(
        `${error.message}\n${logs.join("\n")}`,
      )
    ) {
      return { kind: "no-sol" };
    }
    return { kind: "unknown" };
  }

  if (error instanceof TxFailedError) {
    const failed = (
      error.err as { InstructionError?: [number, { Custom?: number } | string] }
    ).InstructionError;
    if (failed && failed[0] === pickdIx && typeof failed[1] === "object") {
      const name =
        failed[1].Custom === undefined
          ? undefined
          : PICKD_ERRORS.get(failed[1].Custom);
      if (name) return { kind: "program", name };
    }
    if (JSON.stringify(error.err).includes("InsufficientFundsForRent"))
      return { kind: "no-sol" };
  }

  return { kind: "unknown" };
}
