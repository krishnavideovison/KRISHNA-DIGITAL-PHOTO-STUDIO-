import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';

export async function downloadInvoiceAsPDF(
  element: HTMLElement,
  billNo: string,
  custName: string
): Promise<void> {
  const prevWidth = element.style.width;
  const prevMaxWidth = element.style.maxWidth;
  const prevMinHeight = element.style.minHeight;
  const prevBorderRadius = element.style.borderRadius;
  const prevBoxShadow = element.style.boxShadow;

  try {
    // Force exact A4 pixel width (794px ~ 210mm at 96dpi) for crisp export even on mobile screens
    element.style.width = '794px';
    element.style.maxWidth = '794px';
    element.style.minHeight = '1122px';
    element.style.borderRadius = '0px';
    element.style.boxShadow = 'none';

    const dataUrl = await toPng(element, {
      quality: 0.98,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      width: 794,
      style: {
        margin: '0',
      },
    });

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 5;
    const renderWidth = pageWidth - margin * 2;

    const img = new Image();
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error('Image load failed'));
      img.src = dataUrl;
    });

    const proportionalHeight = (img.height * renderWidth) / img.width;
    const maxRenderHeight = pageHeight - margin * 2;
    const finalHeight = Math.min(proportionalHeight, maxRenderHeight);
    const finalWidth =
      proportionalHeight > maxRenderHeight
        ? (img.width * maxRenderHeight) / img.height
        : renderWidth;
    const xOffset = (pageWidth - finalWidth) / 2;

    pdf.addImage(dataUrl, 'PNG', xOffset, margin, finalWidth, finalHeight, undefined, 'FAST');

    const safeBillNo = (billNo || 'Invoice').replace(/[^a-zA-Z0-9_\-]/g, '_');
    const safeCust = (custName || 'Customer').trim().replace(/\s+/g, '_').slice(0, 30);
    pdf.save(`${safeBillNo}_${safeCust}.pdf`);
  } finally {
    element.style.width = prevWidth;
    element.style.maxWidth = prevMaxWidth;
    element.style.minHeight = prevMinHeight;
    element.style.borderRadius = prevBorderRadius;
    element.style.boxShadow = prevBoxShadow;
  }
}
