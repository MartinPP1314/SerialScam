use crate::{Result, codes, parse};
use serde::Deserialize;
use serde_json::{Value, json};
use uuid::Uuid;

const INVALID: &str = "Revisa el formato de la serie y los datos del dispositivo.";
const MAX: u64 = 9_007_199_254_740_991;
#[derive(Deserialize)]
pub struct Settings {
    pub serial_format: String,
    pub serial_length: usize,
    pub company: String,
    pub serial_year: Option<u32>,
    pub first_number: u64,
}

fn prefix_ok(s: &str) -> bool {
    s.len() <= 10
        && s.bytes()
            .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit())
}

fn base36(mut n: u128) -> String {
    let mut bytes = [b'0'; 25];
    for digit in bytes.iter_mut().rev() {
        *digit = b"0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"[(n % 36) as usize];
        n /= 36;
    }
    bytes.into_iter().map(char::from).collect()
}

impl Settings {
    pub fn serial(&self, prefix: &str, year: u32, n: u64, offline: Option<Uuid>) -> Result<String> {
        let fmt = &self.serial_format;
        if !(4..=12).contains(&self.serial_length)
            || !(2000..=9999).contains(&year)
            || !(1..=MAX).contains(&n)
            || !(1..=999_999_999_999).contains(&self.first_number)
            || prefix.is_empty()
            || !prefix_ok(prefix)
            || !prefix_ok(&self.company)
            || fmt.len() != 5
            || !['P', 'Y', 'N'].iter().all(|t| fmt.contains(*t))
            || !fmt.bytes().enumerate().all(|(i, b)| {
                if i % 2 == 0 {
                    b"PYN".contains(&b)
                } else {
                    b"-_.".contains(&b)
                }
            })
        {
            return Err(INVALID);
        }
        let mut out = String::new();
        if !self.company.is_empty() {
            out.push_str(&self.company);
            out.push(fmt.as_bytes()[1] as char);
        }
        for t in fmt.chars() {
            match t {
                'P' => out.push_str(prefix),
                'Y' => out.push_str(&year.to_string()),
                'N' => {
                    out.push_str(&format!("{n:0width$}", width = self.serial_length));
                    if let Some(id) = offline {
                        out.push_str("-L");
                        out.push_str(&base36(id.as_u128()));
                    }
                }
                s => out.push(s),
            }
        }
        Ok(out)
    }
}

#[derive(Deserialize)]
struct Capture {
    category_id: Uuid,
    destination_device_id: Option<Uuid>,
    brand: String,
    model: String,
    status: String,
    manufacturer_serial: Option<String>,
    barcode: String,
    barcode_format: String,
    observations: String,
}
fn check_fields(c: &Capture) -> Result<()> {
    for (field, limit) in [(&c.brand, 100), (&c.model, 100), (&c.observations, 2000)] {
        if field.contains('\0') || field.encode_utf16().count() > limit {
            return Err(INVALID);
        }
    }
    if let Some(m) = &c.manufacturer_serial
        && (m.trim().is_empty()
            || m.encode_utf16().count() > 100
            || m.chars().any(char::is_control))
    {
        return Err("La serie del fabricante no es válida.");
    }
    if !matches!(
        &*c.status,
        "Registrado" | "En uso" | "En reparación" | "De baja"
    ) {
        return Err(INVALID);
    }
    Ok(())
}
pub fn validate_fields(value: &Value) -> Result<Value> {
    let c: Capture = parse(value)?;
    check_fields(&c)?;
    Ok(Value::Null)
}

pub fn lookup(input: &Value) -> Result<Value> {
    let c: Capture = parse(&input["row"])?;
    check_fields(&c)?;
    codes::validate(&c.barcode, &c.barcode_format)?;
    let sql="SELECT *,1 AS unique_match FROM registrations WHERE id=? OR generated_serial=? OR
       (manufacturer_serial IS NOT NULL AND upper(trim(manufacturer_serial))=upper(trim(?)))
       OR (manufacturer_serial IS NOT NULL AND upper(trim(manufacturer_serial))=upper(trim(?))) LIMIT 1";
    let soft = "SELECT *,0 AS unique_match FROM registrations WHERE barcode=? AND deleted_at IS NULL ORDER BY created_at DESC,rowid DESC LIMIT 1";
    Ok(
        json!({"identity":{"sql":sql,"args":[c.barcode,c.barcode,c.manufacturer_serial,c.barcode]},
       "shared":{"sql":soft,"args":[c.barcode]}}),
    )
}

#[derive(Deserialize)]
struct NumberRequest {
    settings: Settings,
    year: u32,
    prefix: String,
    #[serde(default)]
    reserved: bool,
    #[serde(default)]
    last: u64,
}
pub fn allocate(input: &Value, preview: bool) -> Result<Value> {
    let req: NumberRequest = parse(input)?;
    let s = req.settings;
    let year = s.serial_year.unwrap_or(req.year);
    let last = req.last;
    if last >= MAX {
        return Err("Se agotó la numeración.");
    }
    let id = Uuid::new_v4();
    let n = if req.reserved {
        last + 1
    } else {
        (last + 1).max(s.first_number)
    };
    let serial = s.serial(
        &req.prefix,
        year,
        n,
        (!req.reserved && !preview).then_some(id),
    )?;
    if preview {
        return Ok(json!(serial));
    }
    let c: Capture = parse(&input["row"])?;
    check_fields(&c)?;
    codes::validate(&c.barcode, &c.barcode_format)?;
    let now = input["now"].as_str().ok_or(INVALID)?;
    chrono::DateTime::parse_from_rfc3339(now).map_err(|_| INVALID)?;
    let (sql, args) = if req.reserved {
        (
            "UPDATE serial_sequences SET last_number=? WHERE id=? AND last_number=? AND range_end>=?",
            json!([n, format!("cloud-{year}"), last, n]),
        )
    } else {
        (
            "INSERT INTO serial_sequences(id,year,last_number) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET last_number=excluded.last_number WHERE last_number=?",
            json!([format!("local-{year}"), year, n, last]),
        )
    };
    let insert="INSERT INTO registrations(id,category_id,destination_device_id,brand,model,barcode,barcode_format,manufacturer_serial,observations,status,generated_serial,created_at,updated_at,edit_id,sync_status,image_url)
      SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,'pending',? WHERE EXISTS (SELECT 1 FROM categories WHERE id=? AND active=1) AND (? IS NULL OR EXISTS (SELECT 1 FROM destination_devices WHERE id=? AND active=1))";
    Ok(json!({"id":id, "sequence":{"sql":sql,"args":args},
      "insert":{"sql":insert,"args":[id,c.category_id,c.destination_device_id,c.brand.trim(),c.model.trim(),c.barcode,c.barcode_format,c.manufacturer_serial.as_deref().map(str::trim),c.observations.trim(),c.status,serial,now,now,Uuid::new_v4()],
      "tail":[c.category_id,c.destination_device_id,c.destination_device_id]}}))
}

#[cfg(test)]
mod tests {
    use super::*;
    fn settings() -> Settings {
        Settings {
            serial_format: "P-Y-N".into(),
            serial_length: 6,
            company: String::new(),
            serial_year: None,
            first_number: 1,
        }
    }
    #[test]
    fn compatible() {
        let mut s = settings();
        assert_eq!(s.serial("NB", 2026, 1, None), Ok("NB-2026-000001".into()));
        s.company = "SC".into();
        s.serial_format = "N.P_Y".into();
        assert_eq!(
            s.serial("NB", 2026, 1234567, None),
            Ok("SC.1234567.NB_2026".into())
        );
        s.serial_format = "P.P.N".into();
        assert!(s.serial("NB", 2026, 1, None).is_err());
    }
    #[test]
    fn concurrent_10000() {
        let jobs: Vec<_> = (0..10)
            .map(|_| {
                std::thread::spawn(|| {
                    let s = settings();
                    (1..=1000)
                        .map(|n| s.serial("NB", 2026, n, Some(Uuid::new_v4())).unwrap())
                        .collect::<Vec<_>>()
                })
            })
            .collect();
        let ids: std::collections::HashSet<_> = jobs
            .into_iter()
            .flat_map(|job| job.join().unwrap())
            .collect();
        assert_eq!(ids.len(), 10000);
    }
}
