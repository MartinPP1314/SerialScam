use crate::Result;
use base64::{Engine, engine::general_purpose::STANDARD};
use image::{ImageFormat, ImageReader, Limits};
use rxing::BarcodeFormat;
use serde_json::{Value, json};
use std::io::Cursor;

fn check_gtin(s: &str) -> bool {
    s.bytes()
        .rev()
        .enumerate()
        .map(|(i, b)| u32::from(b - b'0') * if i % 2 == 1 { 3 } else { 1 })
        .sum::<u32>()
        .is_multiple_of(10)
}
pub fn validate(code: &str, format: &str) -> Result<()> {
    const ERR: &str = "Código ilegible o incompleto. Vuelve a encuadrar la etiqueta.";
    if code.trim().is_empty() || code.contains('\0') || code.encode_utf16().count() > 4096 {
        return Err(ERR);
    }
    match format {
        "qr" | "code39" | "code128" | "pdf417" | "datamatrix" | "manual" => return Ok(()),
        "ean8" | "ean13" | "upc_a" | "upc_e" | "itf" | "itf14" => {}
        _ => return Err("Formato de código no admitido."),
    }
    if !code.bytes().all(|b| b.is_ascii_digit()) {
        return Err(ERR);
    }
    let valid = match format {
        "itf" | "itf14" => code.len() >= 4 && code.len().is_multiple_of(2),
        "upc_e" if code.len() == 8 && code.starts_with(['0', '1']) => {
            let expanded = match code.as_bytes()[6] {
                b'0'..=b'2' => format!(
                    "{}{}0000{}{}",
                    &code[..3],
                    &code[6..7],
                    &code[3..6],
                    &code[7..]
                ),
                b'3' => format!("{}00000{}{}", &code[..4], &code[4..6], &code[7..]),
                b'4' => format!("{}00000{}{}", &code[..5], &code[5..6], &code[7..]),
                _ => format!("{}0000{}", &code[..6], &code[6..]),
            };
            check_gtin(&expanded)
        }
        "ean8" => code.len() == 8 && check_gtin(code),
        "ean13" => code.len() == 13 && check_gtin(code),
        "upc_a" => code.len() == 12 && check_gtin(code),
        _ => false,
    };
    if valid { Ok(()) } else { Err(ERR) }
}

pub fn decode(encoded: &str) -> Result<Value> {
    const ERR: &str = "No se encontró un código legible. Evita reflejos y prueba otra vez.";
    if encoded.len() > 8_000_000 {
        return Err("La imagen es demasiado grande.");
    }
    let bytes = STANDARD.decode(encoded).map_err(|_| ERR)?;
    let mut reader = ImageReader::with_format(Cursor::new(bytes), ImageFormat::Jpeg);
    let mut limits = Limits::default();
    limits.max_image_width = Some(2000);
    limits.max_image_height = Some(2000);
    limits.max_alloc = Some(48_000_000);
    reader.limits(limits);
    let img = reader.decode().map_err(|_| ERR)?.into_luma8();
    let (w, h) = img.dimensions();
    let results = rxing::helpers::detect_multiple_in_luma(img.into_raw(), w, h).map_err(|_| ERR)?;
    if results.len() > 1 {
        return Err("Se detectaron varios códigos. Encuadra solo uno.");
    }
    let r = results.first().ok_or(ERR)?;
    let format = match r.getBarcodeFormat() {
        BarcodeFormat::CODE_128 => "code128",
        BarcodeFormat::CODE_39 => "code39",
        BarcodeFormat::EAN_8 => "ean8",
        BarcodeFormat::EAN_13 => "ean13",
        BarcodeFormat::UPC_A => "upc_a",
        BarcodeFormat::UPC_E => "upc_e",
        BarcodeFormat::ITF => "itf",
        BarcodeFormat::QR_CODE => "qr",
        BarcodeFormat::DATA_MATRIX => "datamatrix",
        BarcodeFormat::PDF_417 => "pdf417",
        _ => return Err(ERR),
    };
    validate(r.getText(), format)?;
    Ok(json!({"data":r.getText(),"type":format}))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn checks() {
        for (code, fmt) in [
            ("5901234123457", "ean13"),
            ("96385074", "ean8"),
            ("036000291452", "upc_a"),
            ("04252614", "upc_e"),
            ("000002", "itf"),
            ("https://example.org", "qr"),
        ] {
            assert!(validate(code, fmt).is_ok());
        }
        for (code, fmt) in [
            ("5901234123458", "ean13"),
            ("04252615", "upc_e"),
            ("123", "itf"),
            ("", "qr"),
            ("x\0y", "manual"),
        ] {
            assert!(validate(code, fmt).is_err());
        }
    }
}
