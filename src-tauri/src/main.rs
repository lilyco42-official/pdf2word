use docx_rs::{AlignmentType, Docx, Paragraph, Run};
use lopdf::Document as PdfDocument;
use serde::{Deserialize, Serialize};

#[derive(Debug, Serialize, Deserialize)]
pub struct ConvertResult {
    pub success: bool,
    pub message: String,
    pub output_path: Option<String>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct PdfInfo {
    pub page_count: usize,
    pub title: String,
    pub author: String,
}

fn extract_text_from_pdf(pdf_path: &str) -> Result<String, String> {
    let doc = PdfDocument::load(pdf_path).map_err(|e| format!("Failed to open PDF: {}", e))?;

    let mut text = String::new();
    let pages = doc.get_pages();

    for (page_num, _) in pages.iter() {
        match doc.extract_text(&[*page_num]) {
            Ok(text_content) => {
                if !text_content.is_empty() {
                    text.push_str(&text_content);
                    text.push_str("\n\n");
                }
            }
            Err(_) => continue,
        }
    }

    if text.trim().is_empty() {
        return Err("No text content found in PDF".to_string());
    }

    Ok(text)
}

fn create_docx_from_text(text: &str, output_path: &str) -> Result<(), String> {
    let paragraphs: Vec<&str> = text.split('\n').collect();

    let mut doc = Docx::new();

    for para in paragraphs {
        let trimmed = para.trim();
        if !trimmed.is_empty() {
            let p = Paragraph::new()
                .add_run(Run::new().add_text(trimmed))
                .align(AlignmentType::Left);
            doc = doc.add_paragraph(p);
        }
    }

    let path = std::path::Path::new(output_path);
    let file =
        std::fs::File::create(path).map_err(|e| format!("Failed to create output file: {}", e))?;

    doc.build()
        .pack(file)
        .map_err(|e| format!("Failed to write DOCX: {}", e))?;

    Ok(())
}

#[tauri::command]
fn get_pdf_info(pdf_path: String) -> Result<PdfInfo, String> {
    let doc = PdfDocument::load(&pdf_path).map_err(|e| format!("Failed to open PDF: {}", e))?;

    let page_count = doc.get_pages().len();

    let title = String::new();
    let author = String::new();

    Ok(PdfInfo {
        page_count,
        title,
        author,
    })
}

#[tauri::command]
fn convert_pdf_to_word(pdf_path: String, output_path: String) -> Result<ConvertResult, String> {
    let text = match extract_text_from_pdf(&pdf_path) {
        Ok(t) => t,
        Err(e) => {
            return Ok(ConvertResult {
                success: false,
                message: format!("Failed to extract text: {}", e),
                output_path: None,
            });
        }
    };

    match create_docx_from_text(&text, &output_path) {
        Ok(_) => Ok(ConvertResult {
            success: true,
            message: "Conversion completed successfully".to_string(),
            output_path: Some(output_path),
        }),
        Err(e) => Ok(ConvertResult {
            success: false,
            message: format!("Failed to create Word document: {}", e),
            output_path: None,
        }),
    }
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![get_pdf_info, convert_pdf_to_word])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
