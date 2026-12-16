use anchor_lang::prelude::*;

#[error_code]
pub enum PickdError {
    #[msg("Invalid Program Data")]
    InvalidProgramData,
    #[msg("Signer is not pickd authority")]
    Unauthorized,
    #[msg("App not found")]
    AppNotFound,
    #[msg("App mint or feed already listed")]
    DuplicateApp,
    #[msg("App list exceeds MAX_APPS")]
    AppListFull,
}
