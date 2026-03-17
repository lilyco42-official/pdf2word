import { invoke } from "@tauri-apps/api/core";
import { open, save } from "@tauri-apps/plugin-dialog";

interface PdfInfo {
  page_count: number;
  title: string;
  author: string;
}

interface ConvertResult {
  success: boolean;
  message: string;
  output_path: string | null;
}

let selectedPdfPath: string | null = null;

const dropZone = document.getElementById("dropZone") as HTMLDivElement;
const fileInfo = document.getElementById("fileInfo") as HTMLDivElement;
const fileName = document.getElementById("fileName") as HTMLDivElement;
const fileDetails = document.getElementById("fileDetails") as HTMLDivElement;
const convertBtn = document.getElementById("convertBtn") as HTMLButtonElement;
const changeBtn = document.getElementById("changeBtn") as HTMLButtonElement;
const status = document.getElementById("status") as HTMLDivElement;

async function selectFile() {
  try {
    const selected = await open({
      multiple: false,
      filters: [{
        name: "PDF",
        extensions: ["pdf"]
      }]
    });

    if (selected && typeof selected === "string") {
      selectedPdfPath = selected;
      await showFileInfo(selected);
    }
  } catch (e) {
    console.error("Failed to select file:", e);
  }
}

async function showFileInfo(pdfPath: string) {
  try {
    const info = await invoke<PdfInfo>("get_pdf_info", { pdfPath });
    
    const fileNameStr = pdfPath.split(/[/\\]/).pop() || pdfPath;
    fileName.textContent = fileNameStr;
    fileDetails.textContent = `Pages: ${info.page_count}${info.author ? ` | Author: ${info.author}` : ''}`;
    
    dropZone.style.display = "none";
    fileInfo.classList.add("active");
    convertBtn.disabled = false;
    changeBtn.style.display = "block";
    status.className = "status";
    status.textContent = "";
  } catch (e) {
    console.error("Failed to get PDF info:", e);
    showStatus("Failed to read PDF file", "error");
  }
}

async function convertFile() {
  if (!selectedPdfPath) return;

  convertBtn.disabled = true;
  convertBtn.textContent = "Converting...";
  showStatus("Converting PDF to Word...", "loading");

  try {
    const outputPath = await save({
      filters: [{
        name: "Word",
        extensions: ["docx"]
      }],
      defaultPath: selectedPdfPath.replace(/\.pdf$/i, ".docx")
    });

    if (!outputPath) {
      convertBtn.disabled = false;
      convertBtn.textContent = "Convert to Word";
      status.className = "status";
      return;
    }

    const result = await invoke<ConvertResult>("convert_pdf_to_word", {
      pdfPath: selectedPdfPath,
      outputPath: outputPath
    });

    if (result.success) {
      showStatus(`✓ ${result.message}\nSaved to: ${result.output_path}`, "success");
    } else {
      showStatus(`✗ ${result.message}`, "error");
    }
  } catch (e) {
    console.error("Conversion failed:", e);
    showStatus(`✗ Conversion failed: ${e}`, "error");
  }

  convertBtn.disabled = false;
  convertBtn.textContent = "Convert to Word";
}

function showStatus(message: string, type: "success" | "error" | "loading") {
  status.textContent = message;
  status.className = `status active ${type}`;
}

function resetUI() {
  selectedPdfPath = null;
  dropZone.style.display = "block";
  fileInfo.classList.remove("active");
  convertBtn.disabled = true;
  changeBtn.style.display = "none";
  status.className = "status";
  status.textContent = "";
}

dropZone.addEventListener("click", selectFile);
convertBtn.addEventListener("click", convertFile);
changeBtn.addEventListener("click", () => {
  resetUI();
});

dropZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropZone.classList.add("dragover");
});

dropZone.addEventListener("dragleave", () => {
  dropZone.classList.remove("dragover");
});

dropZone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropZone.classList.remove("dragover");
});
