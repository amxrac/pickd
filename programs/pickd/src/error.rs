use anchor_lang::prelude::*;

#[error_code]
pub enum PickdError {
    #[msg("Invalid Program Data")]
    InvalidProgramData,
    #[msg("Unauthorized signer")]
    Unauthorized,
    #[msg("App not found")]
    AppNotFound,
    #[msg("App mint or feed already listed")]
    DuplicateApp,
    #[msg("App list exceeds MAX_APPS")]
    AppListFull,
    #[msg("Invalid authority")]
    InvalidAuthority,
    #[msg("No pending authority")]
    NoPendingAuthority,
    #[msg("Invalid keeper pubkey")]
    InvalidKeeper,
    #[msg("Same keeper pubkey")]
    SameKeeper,
    #[msg("Picks exceed budget")]
    OverBudget,
    #[msg("Arithmetic overflow")]
    MathOverflow,
    #[msg("Picks must be distinct")]
    DuplicatePick,
    #[msg("Pick is not in the round's app list")]
    InvalidPick,
    #[msg("Invalid series")]
    InvalidSeries,
    #[msg("App list is being edited")]
    EditingInProgress,
    #[msg("At least 3 apps required")]
    NotEnoughApps,
    #[msg("Round id does not match next_round_id")]
    InvalidRoundId,
    #[msg("Previous round not locked")]
    PreviousRoundNotLocked,
    #[msg("Invalid fee preset")]
    InvalidPreset,
    #[msg("Round is not open for joining")]
    RoundNotOpen,
    #[msg("Lock time not reached")]
    LockTimeNotReached,
    #[msg("Round locked out of order")]
    RoundOutOfOrder,
    #[msg("Round already delegated")]
    AlreadyDelegated,
    #[msg("Round is not locked")]
    RoundNotLocked,
    #[msg("Start deadline passed")]
    StartDeadlinePassed,
    #[msg("Invalid price")]
    InvalidPrice,
    #[msg("Invalid price feed")]
    InvalidFeed,
    #[msg("Feed accounts do not match the round's apps")]
    FeedCountMismatch,
    #[msg("Price is stale")]
    StalePrice,
    #[msg("Round is not live")]
    RoundNotLive,
    #[msg("Round has ended")]
    RoundEnded,
    #[msg("Table index is not the open table")]
    StaleTable,
    #[msg("Table is full")]
    TableFull,
    #[msg("Name too long")]
    NameTooLong,
    #[msg("End time not reached")]
    RoundNotEnded,
    #[msg("Round has not ended")]
    RoundNotFinalized,
    #[msg("Round not delegated")]
    RoundNotDelegated,
    #[msg("Table already settled")]
    TableAlreadySettled,
    #[msg("Table needs at least 2 players to settle")]
    TableNotSettleable,
    #[msg("Entry accounts do not match the table's players")]
    EntryCountMismatch,
    #[msg("Entry does not belong to this table or seat")]
    EntryMismatch,
    #[msg("Table not settled")]
    TableNotSettled,
    #[msg("Entry did not win")]
    NotAWinner,
    #[msg("Entry is not eligible for a refund")]
    EntryNotRefundable,
    #[msg("Already claimed or refunded")]
    AlreadyClaimed,
    #[msg("Start deadline not reached")]
    StartDeadlineNotReached,
}
