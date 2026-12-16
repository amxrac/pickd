use anchor_lang::prelude::*;

#[error_code]
pub enum PickdError {
    #[msg("Invalid Program Data")]
    InvalidProgramData,
    #[msg("Signer is not pickd authority")]
    Unauthorized,
}
