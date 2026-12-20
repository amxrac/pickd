import { AnchorProvider, Program } from "@anchor-lang/core";
import { useAnchorWallet } from "@solana/wallet-adapter-react";
import { useMemo } from "react";
import idl from "@shared/idl/pickd.json";
import type { Pickd } from "@shared/idl/pickd";
import { baseConnection, erConnection } from "./connections";

export const baseProgram = new Program<Pickd>(idl, {
  connection: baseConnection,
});
export const erProgram = new Program<Pickd>(idl, { connection: erConnection });

export function useSigningProgram(): Program<Pickd> | null {
  const wallet = useAnchorWallet();
  return useMemo(
    () =>
      wallet
        ? new Program<Pickd>(
            idl,
            new AnchorProvider(baseConnection, wallet, {
              commitment: "confirmed",
            }),
          )
        : null,
    [wallet],
  );
}
