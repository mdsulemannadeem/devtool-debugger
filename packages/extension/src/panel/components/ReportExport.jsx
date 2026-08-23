import { useState } from "react";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

const REPORT_URL = "http://localhost:8084";

function downloadBlob(content, fileName, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    anchor.click();
    URL.revokeObjectURL(url);
}

async function fetchReport() {
    const response = await fetch(`${REPORT_URL}/report`);
    if (!response.ok) {
        throw new Error(`Report service returned ${response.status}`);
    }
    return response.json();
}

function ReportExport() {
    const [busy, setBusy] = useState("");
    const [error, setError] = useState("");
    const [report, setReport] = useState(null);

    async function exportJson() {
        setBusy("JSON");
        setError("");
        try {
            const report = await fetchReport();
            setReport(report);
            downloadBlob(
                JSON.stringify(report, null, 2),
                "devtools-report.json",
                "application/json"
            );
        } catch (exportError) {
            setError(exportError.message);
        } finally {
            setBusy("");
        }
    }

    async function exportMarkdown() {
        setBusy("Markdown");
        setError("");
        try {
            const response = await fetch(`${REPORT_URL}/report/markdown`);
            if (!response.ok) {
                throw new Error(`Report service returned ${response.status}`);
            }
            downloadBlob(
                await response.text(),
                "devtools-report.md",
                "text/markdown"
            );
        } catch (exportError) {
            setError(exportError.message);
        } finally {
            setBusy("");
        }
    }

    async function exportPdf() {
        setBusy("PDF");
        setError("");
        try {
            const report = await fetchReport();
            setReport(report);
            const reportElement = document.getElementById("report-export-preview");
            if (!reportElement) {
                throw new Error("Report preview is unavailable");
            }

            const reportContent = document.createElement("pre");
            reportContent.dataset.reportContent = "true";
            reportContent.textContent = JSON.stringify(report, null, 2);
            reportContent.style.cssText = "margin-top: 16px; white-space: pre-wrap; overflow-wrap: anywhere; color: #cbd5e1; font: 11px monospace;";
            reportElement.appendChild(reportContent);

            let canvas;
            try {
                canvas = await html2canvas(reportElement, {
                    scale: 1.5,
                    useCORS: true,
                    backgroundColor: "#020617"
                });
            } finally {
                reportElement.removeChild(reportContent);
            }
            const pdf = new jsPDF("p", "mm", "a4");
            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const imageHeight = canvas.height * pageWidth / canvas.width;
            let offset = 0;

            while (offset < imageHeight) {
                if (offset > 0) {
                    pdf.addPage();
                }
                pdf.addImage(
                    canvas.toDataURL("image/jpeg", 0.92),
                    "JPEG",
                    0,
                    -offset,
                    pageWidth,
                    imageHeight
                );
                offset += pageHeight;
            }

            pdf.save("devtools-report.pdf");
        } catch (exportError) {
            setError(exportError.message);
        } finally {
            setBusy("");
        }
    }

    return (
        <section id="report-export-preview" className="mb-4 rounded-lg border border-slate-700 bg-slate-900 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h2 className="text-lg font-semibold">Export report</h2>
                    <p className="mt-1 text-xs text-slate-400">Download the aggregated debugger events.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                    <button onClick={exportJson} disabled={busy} className="rounded bg-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-600 disabled:opacity-50">JSON</button>
                    <button onClick={exportMarkdown} disabled={busy} className="rounded bg-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-600 disabled:opacity-50">Markdown</button>
                    <button onClick={exportPdf} disabled={busy} className="rounded bg-blue-600 px-3 py-1.5 text-xs font-medium hover:bg-blue-500 disabled:opacity-50">{busy || "PDF"}</button>
                </div>
            </div>
            {report && (
                <p className="mt-3 text-xs text-slate-400">
                    Latest snapshot: {report.summary.total} events ({report.summary.security} security).
                </p>
            )}
            {error && <p className="mt-3 text-xs text-red-300">{error}</p>}
        </section>
    );
}

export default ReportExport;