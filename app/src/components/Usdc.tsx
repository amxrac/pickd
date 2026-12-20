import { exactUsdc, formatUsdc } from "../format"

export function Usdc({ amount }: { amount: bigint }) {
  return (
    <span title={exactUsdc(amount) ?? undefined}>
      <span className="num">{formatUsdc(amount)}</span>
      {"\u00a0"}
      <span className="unit">tUSDC</span>
    </span>
  )
}
