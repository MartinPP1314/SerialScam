use crate::{Result, inventory, parse};
use serde::Deserialize;
use serde_json::{Value, json};
use std::collections::HashSet;
use uuid::Uuid;

pub fn migrations(version: u64) -> Result<Value> {
    const SCRIPTS: [&str; 2] = [
        include_str!("../sql/001.sql"),
        include_str!("../sql/002.sql"),
    ];
    if version > SCRIPTS.len() as u64 {
        return Err("Se requiere una versión más reciente de SerialScan.");
    }
    Ok(json!(&SCRIPTS[version as usize..]))
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct Filters {
    query: String,
    day: String,
    from: String,
    to: String,
    category: String,
    status: String,
    pending: bool,
    trash: bool,
    recent: bool,
    order: String,
}
const JOIN: &str = " FROM registrations r JOIN categories c ON r.category_id=c.id LEFT JOIN destination_devices d ON r.destination_device_id=d.id ";
const SELECT: &str = "SELECT r.id,r.created_at,r.updated_at,r.edit_id,r.rev,r.category_id,r.destination_device_id,r.brand,r.model,r.barcode,r.barcode_format,r.manufacturer_serial,r.generated_serial,r.status,r.observations,r.sync_status,r.deleted_at,c.name category,c.icon,d.name destination";
pub fn query(input: &Value) -> Result<Value> {
    let f: Filters = parse(&input["filter"])?;
    let mut clauses = vec![if f.trash {
        "r.deleted_at IS NOT NULL".to_owned()
    } else {
        "r.deleted_at IS NULL".to_owned()
    }];
    let mut args = Vec::new();
    if !f.query.trim().is_empty() {
        let fields = [
            "r.generated_serial",
            "r.barcode",
            "c.name",
            "r.brand",
            "r.model",
            "d.name",
            "r.manufacturer_serial",
            "r.id",
        ];
        let search = fields
            .map(|k| {
                args.push(json!(f.query.trim()));
                format!("instr(lower({k}),lower(?))>0")
            })
            .join(" OR ");
        clauses.push(format!("({search})"));
    }
    for (sql, value) in [
        ("r.category_id=?", &f.category),
        ("r.status=?", &f.status),
        ("date(r.created_at,'localtime')=?", &f.day),
        ("date(r.created_at,'localtime')>=?", &f.from),
        ("date(r.created_at,'localtime')<=?", &f.to),
    ] {
        if !value.is_empty() {
            clauses.push(sql.to_owned());
            args.push(json!(value));
        }
    }
    if f.pending {
        clauses.push("r.sync_status<>'synced'".to_owned());
    }
    if f.recent {
        clauses.push("r.created_at>=?".to_owned());
        args.push(input["since"].clone());
    }
    let criteria = format!("{JOIN} WHERE {}", clauses.join(" AND "));
    let order = match f.order.as_str() {
        "oldest" => "r.created_at,r.rowid",
        "serial" => "r.generated_serial",
        "device" => "c.name COLLATE NOCASE,r.created_at DESC,r.rowid DESC",
        _ => "r.created_at DESC,r.rowid DESC",
    };
    let count = json!({"sql":format!("SELECT count(*) n {criteria}"),"args":args});
    let mut sql = format!("{SELECT}{criteria} ORDER BY {order}");
    if let Some(limit) = input["limit"].as_u64() {
        sql.push_str(" LIMIT ? OFFSET ?");
        args.extend([json!(limit), json!(input["offset"].as_u64().unwrap_or(0))]);
    }
    Ok(json!({"sql":sql,"args":args,"count":count}))
}

pub fn stats(input: &Value) -> Result<Value> {
    let f: Filters = parse(&input["filter"])?;
    let range = "(?='' OR date(created_at,'localtime')>=?) AND (?='' OR date(created_at,'localtime')<=?) AND (?='' OR category_id=?)";
    let args = json!([f.from, f.from, f.to, f.to, f.category, f.category]);
    let totals = format!(
        "SELECT count(*) total, count(CASE WHEN date(created_at,'localtime')=? THEN 1 END) today,
        count(CASE WHEN date(created_at,'localtime') BETWEEN ? AND ? THEN 1 END) week,
        count(CASE WHEN strftime('%Y-%m',created_at,'localtime')=? THEN 1 END) month,
        count(CASE WHEN sync_status<>'synced' THEN 1 END) pending
        FROM registrations WHERE deleted_at IS NULL AND {range}"
    );
    let groups = format!(
        "SELECT category_id,count(*) n FROM registrations WHERE deleted_at IS NULL AND {range} GROUP BY category_id ORDER BY n DESC"
    );
    let duplicates = format!("SELECT count(*) n FROM duplicate_attempts WHERE {range}");
    Ok(json!({"totals":totals,"groups":groups,"duplicates":duplicates,"args":args}))
}

pub fn sync(input: &Value) -> Result<Value> {
    let remote = &input["remote"];
    let local = &input["local"];
    let rev = remote["rev"].as_u64().unwrap_or_default();
    if rev == 0
        || remote["sync_status"] != "synced"
        || (input["submitted"].is_object()
            && (input["submitted"]["id"] != remote["id"]
                || rev <= input["submitted"]["rev"].as_u64().unwrap_or_default()))
    {
        return Err("La nube no confirmó la revisión. Se conservan los cambios locales.");
    }
    let action = if local["rev"].as_u64().is_some_and(|n| n >= rev) {
        "skip"
    } else if local.is_null()
        || local["sync_status"] == "synced"
        || local["sync_status"] == "seed"
        || local["edit_id"] == remote["edit_id"]
    {
        "accept"
    } else if input["submitted"]["edit_id"] == remote["edit_id"]
        || (input["kind"] == "categories" && remote["edit_id"] == remote["id"])
    {
        "pending"
    } else {
        "conflict"
    };
    Ok(json!(action))
}

pub fn backup(file: &Value, owner: &Value) -> Result<Value> {
    const ERR: &str = "Copia incompleta, duplicada o de una versión incompatible.";
    if !matches!(file["version"].as_u64(), Some(1 | 2)) {
        return Err(ERR);
    }
    if !file["owner"].is_null() && file["owner"] != *owner {
        return Err("Inicia sesión con la cuenta original de la copia.");
    }
    let mut serials = HashSet::new();
    let mut manufacturers = HashSet::new();
    let mut count = 0;
    for table in ["categories", "destination_devices", "registrations"] {
        let mut ids = HashSet::new();
        for row in file[table].as_array().ok_or(ERR)? {
            if !ids.insert(parse::<Uuid>(&row["id"])?) {
                return Err(ERR);
            }
            if table == "registrations" {
                inventory::validate_fields(row)?;
                let code = row["barcode"].as_str().ok_or(ERR)?;
                if code.trim().is_empty()
                    || code.contains('\0')
                    || code.chars().count() > 4096
                    || !serials.insert(row["generated_serial"].as_str().ok_or(ERR)?)
                {
                    return Err(ERR);
                }
                if let Some(m) = row["manufacturer_serial"].as_str()
                    && !manufacturers.insert(m.trim().to_ascii_uppercase())
                {
                    return Err(ERR);
                }
                count += 1;
            }
        }
    }
    Ok(json!(count))
}
