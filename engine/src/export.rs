use crate::Result;
use base64::{Engine, engine::general_purpose::STANDARD};
use rust_xlsxwriter::{Format, Workbook};
use serde_json::{Value, json};
use std::fmt::Write;

const FIELDS: [(&str, &str); 15] = [
    ("Número de serie", "generated_serial"),
    ("Tipo", "category"),
    ("Marca", "brand"),
    ("Modelo", "model"),
    ("Código de barras", "barcode"),
    ("Formato", "barcode_format"),
    ("Serie del fabricante", "manufacturer_serial"),
    ("Destino", "destination"),
    ("Fecha (UTC)", "created_at"),
    ("Estado", "status"),
    ("Observaciones", "observations"),
    ("Sincronización", "sync_status"),
    ("UUID", "id"),
    ("Modificación (UTC)", "updated_at"),
    ("Eliminación (UTC)", "deleted_at"),
];
fn cell<'a>(row: &'a Value, key: &str) -> &'a str {
    let value = row[key].as_str().unwrap_or_default();
    if key != "sync_status" {
        return value;
    }
    match value {
        "pending" => "Pendiente",
        "conflict" => "Conflicto",
        "synced" => "Sincronizado",
        _ => "Local",
    }
}
fn escape(value: &str) -> String {
    value
        .replace('&', "&amp;")
        .replace('<', "&lt;")
        .replace('>', "&gt;")
        .replace('"', "&quot;")
}
fn csv(value: &str) -> String {
    let prefix = if value.trim_start().starts_with(['=', '+', '-', '@']) {
        "'"
    } else {
        ""
    };
    format!("\"{prefix}{}\"", value.replace('"', "\"\""))
}
pub fn render(kind: &str, rows: &[Value]) -> Result<Value> {
    const ERR: &str = "No se pudo generar el informe.";
    if rows.is_empty() {
        return Err("No hay registros para exportar.");
    }
    match kind {
        "csv" => {
            let mut out = format!("\u{feff}{}", FIELDS.map(|(h, _)| csv(h)).join(","));
            for row in rows {
                out.push_str("\r\n");
                out.push_str(&FIELDS.map(|(_, k)| csv(cell(row, k))).join(","));
            }
            Ok(json!(out))
        }
        "xlsx" => {
            let mut book = Workbook::new();
            let sheet = book.add_worksheet();
            let header = Format::new()
                .set_bold()
                .set_background_color(0x2563eb)
                .set_font_color(0xffffff);
            sheet.set_name("Inventario").map_err(|_| ERR)?;
            sheet.set_freeze_panes(1, 0).map_err(|_| ERR)?;
            sheet
                .autofilter(0, 0, rows.len() as u32, FIELDS.len() as u16 - 1)
                .map_err(|_| ERR)?;
            for (j, (h, _)) in FIELDS.iter().enumerate() {
                sheet
                    .set_column_width(j as u16, if j == 0 { 48 } else { 26 })
                    .map_err(|_| ERR)?;
                sheet
                    .write_string_with_format(0, j as u16, *h, &header)
                    .map_err(|_| ERR)?;
            }
            for (i, row) in rows.iter().enumerate() {
                for (j, (_, key)) in FIELDS.iter().enumerate() {
                    sheet
                        .write_string(i as u32 + 1, j as u16, cell(row, key))
                        .map_err(|_| ERR)?;
                }
            }
            Ok(json!(
                STANDARD.encode(book.save_to_buffer().map_err(|_| ERR)?)
            ))
        }
        "pdf" => {
            let mut html = format!(
                "<!doctype html><html lang='es'><meta charset='utf-8'><style>@page{{margin:24pt}}body{{font:12px sans-serif;color:#0F172A}}h1,b{{color:#2563EB}}article{{page-break-inside:avoid;border-top:1px solid #CBD5E1;padding:12px 0;line-height:1.6;overflow-wrap:anywhere;white-space:pre-wrap}}b{{font-size:16px}}</style><h1>SerialScan · Inventario</h1><p>{} registros</p>",
                rows.len()
            );
            for row in rows {
                html.push_str("<article>");
                for (h, k) in FIELDS {
                    let value = escape(cell(row, k));
                    if k == "generated_serial" {
                        write!(html, "<b>{value}</b>").map_err(|_| ERR)?
                    } else if !value.is_empty() {
                        write!(html, "<div><strong>{h}</strong> &nbsp;{value}</div>")
                            .map_err(|_| ERR)?
                    }
                }
                html.push_str("</article>");
            }
            html.push_str("</html>");
            Ok(json!(html))
        }
        _ => Err(ERR),
    }
}
