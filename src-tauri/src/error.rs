use serde::Serialize;
use thiserror::Error;

// The serde attributes produce the `{ code, message }` JSON directly. In tests,
// ts-rs exports the matching TypeScript type to src/shared/bindings/AppError.ts.
/// An error a command returns to the frontend, serialized as `{ code, message }`.
#[derive(Debug, Error, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
#[serde(tag = "code", content = "message", rename_all = "SCREAMING_SNAKE_CASE")]
pub enum AppError {
    #[error("Validation failed: {0}")]
    Validation(String),

    #[error("Internal error: {0}")]
    Internal(String),
}

pub type AppResult<T> = Result<T, AppError>;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_validation_error_serializes_to_json() {
        let err = AppError::Validation("Name cannot be empty".to_string());
        let json = serde_json::to_value(&err).unwrap();
        assert_eq!(json["code"], "VALIDATION");
        assert_eq!(json["message"], "Name cannot be empty");
    }

    #[test]
    fn test_internal_error_serializes_to_json() {
        let err = AppError::Internal("Unexpected failure".to_string());
        let json = serde_json::to_value(&err).unwrap();
        assert_eq!(json["code"], "INTERNAL");
        assert_eq!(json["message"], "Unexpected failure");
    }

    #[test]
    fn test_validation_error_display() {
        let err = AppError::Validation("bad input".to_string());
        assert_eq!(format!("{err}"), "Validation failed: bad input");
    }

    #[test]
    fn test_internal_error_display() {
        let err = AppError::Internal("oops".to_string());
        assert_eq!(format!("{err}"), "Internal error: oops");
    }

    #[test]
    fn test_app_result_ok() {
        let result: AppResult<String> = Ok("success".to_string());
        assert!(result.is_ok());
    }

    #[test]
    fn test_app_result_err() {
        let result: AppResult<String> = Err(AppError::Validation("fail".to_string()));
        assert!(result.is_err());
    }
}
