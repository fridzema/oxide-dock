use crate::error::{AppError, AppResult};
use crate::state::AppState;
use serde::Serialize;

/// What `get_app_info` returns. Exported to src/shared/bindings/AppInfo.ts by ts-rs in tests.
#[derive(Debug, Serialize)]
#[cfg_attr(test, derive(ts_rs::TS), ts(export))]
pub struct AppInfo {
    pub name: String,
    pub visit_count: u32,
}

pub fn greet(name: &str) -> String {
    format!("Hello, {name}! You've been greeted from Rust!")
}

pub fn greet_checked(name: &str) -> AppResult<String> {
    if name.trim().is_empty() {
        return Err(AppError::Validation("Name cannot be empty".to_string()));
    }
    Ok(format!("Hello, {name}! You've been greeted from Rust!"))
}

pub fn get_app_info(state: &AppState) -> AppResult<AppInfo> {
    let mut count = state
        .visit_count
        .lock()
        .map_err(|e| AppError::Internal(format!("Lock poisoned: {e}")))?;
    *count = count.saturating_add(1);
    Ok(AppInfo {
        name: state.app_name.clone(),
        visit_count: *count,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_greet() {
        let result = greet("World");
        assert_eq!(result, "Hello, World! You've been greeted from Rust!");
    }

    #[test]
    fn test_greet_empty() {
        let result = greet("");
        assert_eq!(result, "Hello, ! You've been greeted from Rust!");
    }

    #[test]
    fn test_greet_checked_valid() {
        let result = greet_checked("World");
        assert_eq!(
            result.unwrap(),
            "Hello, World! You've been greeted from Rust!"
        );
    }

    #[test]
    fn test_greet_checked_empty() {
        let result = greet_checked("");
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert!(matches!(err, AppError::Validation(_)));
        assert_eq!(format!("{err}"), "Validation failed: Name cannot be empty");
    }

    #[test]
    fn test_greet_checked_whitespace() {
        let result = greet_checked("   ");
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert!(matches!(err, AppError::Validation(_)));
    }

    #[test]
    fn test_get_app_info() {
        let state = AppState::default();
        let result = get_app_info(&state);
        assert!(result.is_ok());
        let info = result.unwrap();
        assert_eq!(info.name, "OxideDock");
        assert_eq!(info.visit_count, 1);
    }

    #[test]
    fn test_get_app_info_increments() {
        let state = AppState::default();
        let _ = get_app_info(&state).unwrap();
        let info = get_app_info(&state).unwrap();
        assert_eq!(info.visit_count, 2);
    }

    #[test]
    fn test_get_app_info_saturates_at_max() {
        let state = AppState::default();
        *state.visit_count.lock().unwrap() = u32::MAX;
        let info = get_app_info(&state).unwrap();
        assert_eq!(info.visit_count, u32::MAX);
    }

    #[test]
    fn test_get_app_info_poisoned_mutex() {
        let state = AppState::default();
        // Poison the mutex by panicking while holding it
        let _ = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| {
            let _lock = state.visit_count.lock().unwrap();
            panic!("poison the mutex");
        }));
        let result = get_app_info(&state);
        assert!(result.is_err());
        let err = result.unwrap_err();
        assert!(matches!(err, AppError::Internal(_)));
    }

    #[test]
    fn test_app_info_serialization() {
        let info = AppInfo {
            name: "Test".to_string(),
            visit_count: 42,
        };
        let json = serde_json::to_value(&info).unwrap();
        assert_eq!(json["name"], "Test");
        assert_eq!(json["visit_count"], 42);
    }
}
