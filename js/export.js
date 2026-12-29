// PDF-la ₹ theriyaadhu, so "Rs."
export const pdfMoney = (amount) =>
  `Rs. ${Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

// sheets = [{ name: "Summary", rows: [[...], [...]] }]
export const downloadExcel = (fileName, sheets) => {
  if (!window.XLSX) {
    alert("Excel library not loaded. Check your internet and refresh.");
    return;
  }

  const workbook = window.XLSX.utils.book_new();

  sheets.forEach(({ name, rows }) => {
    const sheet = window.XLSX.utils.aoa_to_sheet(rows);
    const width = Math.max(...rows.map((row) => row.length));

    // Column width auto
    sheet["!cols"] = Array.from({ length: width }, (_, index) => ({
      wch: Math.min(40, Math.max(...rows.map((row) => String(row[index] ?? "").length)) + 2),
    }));

    window.XLSX.utils.book_append_sheet(workbook, sheet, name.slice(0, 31));
  });

  window.XLSX.writeFile(workbook, `${fileName}.xlsx`);
};

// sections = [{ heading, head: [...], body: [[...]], foot: [...] }]
export const downloadPdf = (fileName, title, subtitle, sections, landscape = false) => {
  const jsPDF = window.jspdf?.jsPDF;
  if (!jsPDF) {
    alert("PDF library not loaded. Check your internet and refresh.");
    return;
  }

  const doc = new jsPDF({ orientation: landscape ? "landscape" : "portrait", unit: "pt", format: "a4" });
  if (typeof doc.autoTable !== "function") {
    alert("PDF table plugin not loaded. Check your internet and refresh.");
    return;
  }

  const pageHeight = doc.internal.pageSize.getHeight();

  doc.setFontSize(18);
  doc.setTextColor(15, 27, 45);
  doc.text(title, 40, 48);
  doc.setFontSize(10);
  doc.setTextColor(90, 106, 128);
  doc.text(subtitle, 40, 66);

  let y = 92;

  sections.forEach(({ heading, head, body, foot }) => {
    if (y > pageHeight - 140) {
      doc.addPage();
      y = 48;
    }

    doc.setFontSize(12);
    doc.setTextColor(15, 27, 45);
    doc.text(heading, 40, y);

    doc.autoTable({
      startY: y + 8,
      head: [head],
      body,
      foot: foot ? [foot] : undefined,
      showFoot: "lastPage",
      theme: "striped",
      headStyles: { fillColor: [11, 99, 206] },
      footStyles: { fillColor: [231, 240, 252], textColor: [15, 27, 45] },
      styles: { fontSize: 9 },
      margin: { left: 40, right: 40 },
    });

    y = doc.lastAutoTable.finalY + 28;
  });

  doc.setFontSize(8);
  doc.setTextColor(120);
  doc.text("Demo document with fictional data.", 40, pageHeight - 24);

  doc.save(`${fileName}.pdf`);
};