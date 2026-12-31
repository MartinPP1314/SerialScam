mod bridge;
mod codes;
mod export;
mod inventory;
mod storage;

use serde::de::DeserializeOwned;
use serde_json::{Value, json};
pub type Result<T> = std::result::Result<T, &'static str>;
const ERR: &str = "Los datos recibidos no son válidos.";
fn parse<T: DeserializeOwned>(v: &Value) -> Result<T> {
    T::deserialize(v).map_err(|_| ERR)
}

fn dispatch(raw: &str) -> Result<Value> {
    let input: Value = serde_json::from_str(raw).map_err(|_| ERR)?;
    match input["op"].as_str().ok_or(ERR)? {
        "migrate" => storage::migrations(input["version"].as_u64().ok_or(ERR)?),
        "decode" => codes::decode(input["jpeg"].as_str().ok_or(ERR)?),
        "validate" => {
            codes::validate(
                input["barcode"].as_str().ok_or(ERR)?,
                input["barcode_format"].as_str().ok_or(ERR)?,
            )?;
            Ok(Value::Null)
        }
        "fields" => inventory::validate_fields(&input["row"]),
        "lookup" => inventory::lookup(&input),
        "sequence" => inventory::allocate(&input, false),
        "preview" => inventory::allocate(&input, true),
        "list" => storage::query(&input),
        "stats" => storage::stats(&input),
        "sync" => storage::sync(&input),
        "backup" => storage::backup(&input["file"], &input["owner"]),
        "export" => export::render(
            input["format"].as_str().ok_or(ERR)?,
            input["rows"].as_array().ok_or(ERR)?,
        ),
        _ => Err(ERR),
    }
}

pub fn call(raw: &str) -> String {
    std::panic::catch_unwind(|| match dispatch(raw) {
        Ok(value) => json!({"value":value}).to_string(),
        Err(error) => json!({"error":error}).to_string(),
    })
    .unwrap_or_else(|_| json!({"error":"No se pudo procesar la operación."}).to_string())
}
