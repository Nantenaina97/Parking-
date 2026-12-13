package mg.parking.service;

import com.lowagie.text.Chunk;
import com.lowagie.text.Document;
import com.lowagie.text.Element;
import com.lowagie.text.Font;
import com.lowagie.text.FontFactory;
import com.lowagie.text.PageSize;
import com.lowagie.text.Paragraph;
import com.lowagie.text.Phrase;
import com.lowagie.text.Rectangle;
import com.lowagie.text.pdf.PdfPCell;
import com.lowagie.text.pdf.PdfPTable;
import com.lowagie.text.pdf.PdfWriter;
import mg.parking.domain.Payment;
import mg.parking.domain.Reservation;
import org.springframework.stereotype.Service;

import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.format.DateTimeFormatter;
import java.util.Locale;

@Service
public class InvoiceService {

    private static final Color PRIMARY = new Color(20, 43, 74);
    private static final Color SECONDARY = new Color(37, 99, 235);
    private static final Color ACCENT = new Color(245, 158, 11);
    private static final Color LIGHT = new Color(248, 250, 252);
    private static final DateTimeFormatter DATE_TIME = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm", Locale.FRANCE);

    public byte[] buildInvoice(Reservation reservation, Payment payment) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        Document document = new Document(PageSize.A4, 40, 40, 40, 40);
        try {
            PdfWriter.getInstance(document, out);
            document.open();

            PdfPTable header = new PdfPTable(new float[]{2.2f, 1f});
            header.setWidthPercentage(100);

            PdfPCell brand = new PdfPCell();
            brand.setBorder(Rectangle.NO_BORDER);
            Paragraph title = new Paragraph("PARKING MANAGEMENT",
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 18, PRIMARY));
            brand.addElement(title);
            brand.addElement(new Paragraph("Gestion intelligente de stationnement",
                    FontFactory.getFont(FontFactory.HELVETICA, 10, Color.GRAY)));
            brand.addElement(new Paragraph("Antananarivo, Madagascar",
                    FontFactory.getFont(FontFactory.HELVETICA, 9, Color.GRAY)));
            brand.addElement(new Paragraph("contact@parking.mg  •  +261 34 00 000 00",
                    FontFactory.getFont(FontFactory.HELVETICA, 9, Color.GRAY)));
            header.addCell(brand);

            PdfPCell invoiceCell = new PdfPCell();
            invoiceCell.setBorder(Rectangle.NO_BORDER);
            invoiceCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
            Paragraph invoiceTitle = new Paragraph("FACTURE",
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 22, SECONDARY));
            invoiceTitle.setAlignment(Element.ALIGN_RIGHT);
            invoiceCell.addElement(invoiceTitle);
            Paragraph ref = new Paragraph(reservation.getReference(),
                    FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, PRIMARY));
            ref.setAlignment(Element.ALIGN_RIGHT);
            invoiceCell.addElement(ref);
            Paragraph date = new Paragraph("Émise le " + java.time.LocalDateTime.now().format(DATE_TIME),
                    FontFactory.getFont(FontFactory.HELVETICA, 9, Color.GRAY));
            date.setAlignment(Element.ALIGN_RIGHT);
            invoiceCell.addElement(date);
            header.addCell(invoiceCell);

            document.add(header);
            document.add(Chunk.NEWLINE);

            PdfPTable parties = new PdfPTable(new float[]{1f, 1f});
            parties.setWidthPercentage(100);
            parties.addCell(infoCell("CLIENT",
                    reservation.getUser().getFullName().trim() + "\n"
                            + reservation.getUser().getEmail() + "\n"
                            + (reservation.getUser().getPhone() != null ? reservation.getUser().getPhone() : "")));
            parties.addCell(infoCell("PARKING",
                    reservation.getParking().getName() + "\n"
                            + reservation.getParking().getAddress() + "\n"
                            + (reservation.getParking().getCity() != null ? reservation.getParking().getCity() : "")));
            document.add(parties);
            document.add(Chunk.NEWLINE);

            PdfPTable details = new PdfPTable(new float[]{2.4f, 1f, 1f, 1.2f});
            details.setWidthPercentage(100);
            details.setHeaderRows(1);
            addHeaderCell(details, "Désignation");
            addHeaderCell(details, "Place");
            addHeaderCell(details, "Durée");
            addHeaderCell(details, "Montant");

            long minutes = java.time.Duration.between(reservation.getStartTime(),
                    reservation.getCheckedOutAt() != null ? reservation.getCheckedOutAt() : reservation.getEndTime()).toMinutes();
            long hours = Math.max(1, (long) Math.ceil(minutes / 60.0));
            addBodyCell(details, "Stationnement — " + reservation.getParking().getName()
                    + "\nVéhicule " + reservation.getPlateNumber());
            addBodyCell(details, reservation.getSpot().getCode());
            addBodyCell(details, hours + " h");
            addBodyCell(details, formatAmount(reservation.getAmount()));

            addBodyCell(details, "Période\n" + reservation.getStartTime().format(DATE_TIME)
                    + " → " + reservation.getEndTime().format(DATE_TIME));
            addBodyCell(details, "—");
            addBodyCell(details, "—");
            addBodyCell(details, "—");
            document.add(details);
            document.add(Chunk.NEWLINE);

            PdfPTable totals = new PdfPTable(new float[]{2.6f, 1f});
            totals.setWidthPercentage(60);
            totals.setHorizontalAlignment(Element.ALIGN_RIGHT);
            addTotalRow(totals, "Sous-total", formatAmount(reservation.getAmount()), false);
            addTotalRow(totals, "TVA (0 %)", "0 Ar", false);
            addTotalRow(totals, "TOTAL À PAYER", formatAmount(reservation.getAmount()), true);
            document.add(totals);
            document.add(Chunk.NEWLINE);

            String status = payment == null ? "Non enregistré" : switch (payment.getStatus()) {
                case PAYE -> "Payé";
                case EN_ATTENTE -> "En attente de validation";
                case REMBOURSE -> "Remboursé";
                case ANNULE -> "Annulé";
            };
            String method = payment == null ? "—" : payment.getMethod().name().replace('_', ' ');
            Paragraph paymentInfo = new Paragraph(
                    "Statut du paiement : " + status + "     •     Moyen : " + method,
                    FontFactory.getFont(FontFactory.HELVETICA, 10, PRIMARY));
            paymentInfo.setSpacingBefore(6);
            document.add(paymentInfo);

            document.add(Chunk.NEWLINE);
            Paragraph footer = new Paragraph(
                    "Merci de votre confiance. Cette facture est générée automatiquement par Parking Management.\n"
                            + "Devise : Ariary (Ar) — Document non contractuel en cas de non-paiement.",
                    FontFactory.getFont(FontFactory.HELVETICA, 8, Color.GRAY));
            footer.setAlignment(Element.ALIGN_CENTER);
            document.add(footer);

            document.close();
            return out.toByteArray();
        } catch (Exception ex) {
            throw new IllegalStateException("Impossible de générer la facture PDF.", ex);
        } finally {
            if (document.isOpen()) {
                document.close();
            }
        }
    }

    private PdfPCell infoCell(String label, String value) {
        PdfPCell cell = new PdfPCell();
        cell.setPadding(12);
        cell.setBorderColor(new Color(226, 232, 240));
        cell.setBackgroundColor(LIGHT);
        Paragraph labelParagraph = new Paragraph(label,
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 8, SECONDARY));
        cell.addElement(labelParagraph);
        cell.addElement(new Paragraph(value,
                FontFactory.getFont(FontFactory.HELVETICA, 10, PRIMARY)));
        return cell;
    }

    private void addHeaderCell(PdfPTable table, String text) {
        PdfPCell cell = new PdfPCell(new Phrase(text,
                FontFactory.getFont(FontFactory.HELVETICA_BOLD, 9, Color.WHITE)));
        cell.setBackgroundColor(PRIMARY);
        cell.setPadding(8);
        cell.setBorderColor(PRIMARY);
        table.addCell(cell);
    }

    private void addBodyCell(PdfPTable table, String text) {
        PdfPCell cell = new PdfPCell(new Phrase(text,
                FontFactory.getFont(FontFactory.HELVETICA, 9, PRIMARY)));
        cell.setPadding(8);
        cell.setBorderColor(new Color(226, 232, 240));
        table.addCell(cell);
    }

    private void addTotalRow(PdfPTable table, String label, String value, boolean highlight) {
        Font font = FontFactory.getFont(FontFactory.HELVETICA_BOLD, 11, highlight ? Color.WHITE : PRIMARY);
        PdfPCell labelCell = new PdfPCell(new Phrase(label, font));
        PdfPCell valueCell = new PdfPCell(new Phrase(value, font));
        valueCell.setHorizontalAlignment(Element.ALIGN_RIGHT);
        Color background = highlight ? SECONDARY : LIGHT;
        labelCell.setBackgroundColor(background);
        valueCell.setBackgroundColor(background);
        labelCell.setPadding(8);
        valueCell.setPadding(8);
        labelCell.setBorderColor(new Color(226, 232, 240));
        valueCell.setBorderColor(new Color(226, 232, 240));
        table.addCell(labelCell);
        table.addCell(valueCell);
    }

    private String formatAmount(BigDecimal amount) {
        NumberFormat format = NumberFormat.getNumberInstance(Locale.FRANCE);
        format.setMaximumFractionDigits(0);
        return format.format(amount == null ? BigDecimal.ZERO : amount) + " Ar";
    }
}
