# Troughline — strategy

## Idea
Buy the pause after a dip. Across ETH, SOL and RAY,
an asset that has sagged well under its own recent mean and then prints
a bar closing up on the bar before it is usually done falling for now.
One position at a time, never two assets at once, never a short.

## Entry
When flat: the close is at least 40 bps below the mean of the last 6
closes (current bar included) **and** the close is at or above the
previous bar's close. Buy 100% of total holdings. The first qualifying
asset in a step wins; a 2-bar pause follows every exit, and no entry
opens at step 260 or later.

## Exits (on the held asset's own line)
- Take profit: close 400 bps above the fill open.
- Trailing stop: 40 bps under the highest close since entry, armed only
  once the close is 50 bps above the fill open.
- Hard stop: close 120 bps under the fill open.
- Time cap: 48 bars (12 hours) after the fill step.
A sell is for 100% of holdings; the fill leaves a dust remainder (the
ledger floors the quantity), so the bot sells again on the next line of
the same asset until the position is fully closed.

## Bookkeeping
The bot tracks its own balance and quantities in BigInt, applying each
pending order at the next candle's open as the ledger does.

## Practice window (1–4 Dec, 288 steps)
Score 1,095,981,464 pBTC, final 1,116,115,295 pBTC, drawdown 18,039
millionths, 21 trades. The exit block is a plateau: TP 350–500 with a
30–40 bps trail all score within ~1% of this.