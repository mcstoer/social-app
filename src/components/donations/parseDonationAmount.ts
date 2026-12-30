export function parseDonationAmount(text: string): number | null {
  // Number alone also accepts formats like 0x10 and 1e3.
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text.trim())) return null

  const amount = Number(text)
  return amount > 0 ? amount : null
}
