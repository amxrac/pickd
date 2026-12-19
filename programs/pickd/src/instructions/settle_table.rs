use crate::{constants::*, error::*, state::*};
use anchor_lang::prelude::*;

#[event]
pub struct TableSettled {
    pub round: Pubkey,
    pub preset: u8,
    pub table_index: u32,
    pub winners: u8,
    pub winner_count: u8,
    pub top_score: i64,
}

#[derive(Accounts)]
#[instruction(series: u8, id: u64, preset: u8, table_index: u32)]
pub struct SettleTable<'info> {
    #[account(
        seeds = [ROUND_SEED, &series.to_le_bytes(), &id.to_le_bytes()],
        bump = round_account.bump,
    )]
    pub round_account: Account<'info, RoundAccount>,

    #[account(
        mut,
        seeds = [TABLE_SEED, round_account.key().as_ref(), &preset.to_le_bytes(), &table_index.to_le_bytes()],
        bump = table_account.bump,
    )]
    pub table_account: Account<'info, TableAccount>,
}

impl<'info> SettleTable<'info> {
    pub fn settle_table(&mut self, entries: &[AccountInfo<'info>]) -> Result<()> {
        let round = &self.round_account;
        require!(
            round.status == RoundStatus::Ended,
            PickdError::RoundNotFinalized
        );

        let table_key = self.table_account.key();
        let table = &mut self.table_account;
        require!(!table.settled, PickdError::TableAlreadySettled);

        let seats = table.players.len();
        require!(seats >= MIN_PLAYERS, PickdError::TableNotSettleable);
        require!(entries.len() == seats, PickdError::EntryCountMismatch);

        let mut scores = [0i64; MAX_SEATS];
        for (seat, info) in entries.iter().enumerate() {
            require_keys_eq!(*info.owner, crate::ID, PickdError::EntryMismatch);

            let data = info.try_borrow_data()?;
            let entry = EntryAccount::try_deserialize(&mut &data[..])?;

            require_keys_eq!(entry.table, table_key, PickdError::EntryMismatch);
            require_keys_eq!(entry.player, table.players[seat], PickdError::EntryMismatch);
            scores[seat] = round.entry_score(&entry.picks);
        }

        let top = scores[..seats]
            .iter()
            .copied()
            .max()
            .ok_or(PickdError::TableNotSettleable)?;

        let mut winners = 0u8;
        let mut winner_count = 0u8;
        for (seat, &score) in scores[..seats].iter().enumerate() {
            if score == top {
                winners |= 1 << seat;
                winner_count += 1;
            }
        }

        table.scores = scores;
        table.winners = winners;
        table.winner_count = winner_count;
        table.settled = true;

        emit!(TableSettled {
            round: round.key(),
            preset: table.preset,
            table_index: table.index,
            winners,
            winner_count,
            top_score: top,
        });

        Ok(())
    }
}

pub fn handler<'info>(
    ctx: Context<'info, SettleTable<'info>>,
    _series: u8,
    _id: u64,
    _preset: u8,
    _table_index: u32,
) -> Result<()> {
    let entries = ctx.remaining_accounts;
    ctx.accounts.settle_table(entries)?;
    Ok(())
}
