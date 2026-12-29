/**
 * Zero-dependency pure-JS PDF 1.4 generator for FitOps Lite Health Checkup Report.
 * Produces a valid downloadable .pdf file using standard Helvetica font.
 */
function pdfEscape(text) {
  return String(text || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfBytes(lines) {
  const commands = [
    // Emerald top banner
    '0.02 0.59 0.41 rg',
    '0 742 612 50 re f',
    '1 1 1 rg',
    'BT /F2 18 Tf 40 762 Td (FitOps Lite - Health Checkup Report) Tj ET',
    '0.06 0.09 0.16 rg',
  ];

  let y = 708;
  for (const line of lines) {
    const font = line.bold ? '/F2' : '/F1';
    const size = line.size || 11;
    commands.push(`BT ${font} ${size} Tf 40 ${y} Td (${pdfEscape(line.text)}) Tj ET`);
    y -= line.gap || 18;
    if (y < 48) break;
  }

  const stream = commands.join('\n');
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj',
    `6 0 obj << /Length ${stream.length} >> stream\n${stream}\nendstream endobj`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += `${obj}\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new TextEncoder().encode(pdf);
}

const CATEGORY_LABELS = {
  underweight: 'Underweight (below 18.5)',
  normal: 'Normal range (18.5 - 24.9)',
  overweight: 'Overweight (25.0 - 29.9)',
  obesity: 'Obesity range (30.0+)',
  minor_not_assessed: 'Not assessed (under age 18 - adult BMI cutoffs do not apply)',
};

export function downloadHealthReportPdf(profile, userName = 'Customer') {
  const lines = [
    { text: `Prepared for: ${userName}`, bold: true, size: 13, gap: 22 },
    { text: `Generated on: ${new Date().toLocaleDateString('en-IN')}`, size: 10, gap: 26 },
    { text: 'Body Measurements Summary', bold: true, size: 13, gap: 20 },
    { text: `Age: ${profile.age} years`, gap: 18 },
    { text: `Height: ${profile.heightCm} cm`, gap: 18 },
    { text: `Weight: ${profile.weightKg} kg`, gap: 18 },
    { text: `Sex (optional): ${profile.sex || 'unspecified'}`, gap: 18 },
    { text: `Fitness Goal: ${String(profile.fitnessGoal || '').replace(/_/g, ' ')}`, gap: 26 },
    { text: 'BMI Screening Result', bold: true, size: 13, gap: 20 },
    { text: `Calculated BMI: ${profile.bmi} kg/m^2`, bold: true, size: 14, gap: 22 },
    { text: `Screening Category: ${CATEGORY_LABELS[profile.bmiCategory] || profile.bmiCategory}`, gap: 28 },
    { text: 'Standard Adult BMI Screening Reference (Ages 18+ Only):', bold: true, size: 11, gap: 18 },
    { text: '  - Below 18.5 : Underweight', size: 10, gap: 15 },
    { text: '  - 18.5 - 24.9 : Normal range', size: 10, gap: 15 },
    { text: '  - 25.0 - 29.9 : Overweight', size: 10, gap: 15 },
    { text: '  - 30.0 and above : Obesity range', size: 10, gap: 28 },
    { text: 'Important Privacy & Medical Notice', bold: true, size: 12, gap: 18 },
    { text: 'BMI is a basic screening measure, NOT a medical diagnosis.', size: 10, gap: 15 },
    { text: 'Adult BMI cutoffs are not appropriate for children or teenagers under 18.', size: 10, gap: 15 },
    { text: 'Stored only with explicit consent. Never sent to FitBuddy AI / Gemini.', size: 10, gap: 15 },
    { text: 'You can edit or permanently delete this record anytime inside FitOps Lite.', size: 10, gap: 20 },
  ];

  const bytes = buildPdfBytes(lines);
  const blob = new Blob([bytes], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'FitOps-Health-Checkup-Report.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
