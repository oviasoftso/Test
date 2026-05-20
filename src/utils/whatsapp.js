/**
 * Opens WhatsApp with a pre-filled message to a phone number.
 * Phone should be in international format e.g. +263771234567
 * Strips spaces, dashes, parentheses and the leading + for the URL.
 */
export function sendWhatsApp(phone, message) {
  if (!phone) return;
  const cleaned = phone.replace(/[^\d]/g, '');
  const encoded = encodeURIComponent(message || '');
  window.open(`https://wa.me/${cleaned}?text=${encoded}`, '_blank');
}

export const WA_TEMPLATES = {
  leave_approved: (student, dates) =>
    `Dear Parent/Guardian,\n\nThis is to inform you that *${student}'s* leave request (${dates}) has been *APPROVED* by Marist Brothers Dete Boarding.\n\nPlease ensure safe travel and timely return on the agreed date.\n\n_Marist Brothers Dete – Boarding Administration_`,

  leave_rejected: (student, dates) =>
    `Dear Parent/Guardian,\n\n*${student}'s* leave request (${dates}) has been *DECLINED*.\n\nPlease contact the school office for further information or to discuss an alternative arrangement.\n\n_Marist Brothers Dete – Boarding Administration_`,

  absence_alert: (student) =>
    `⚠️ *URGENT ALERT*\n\nDear Parent/Guardian,\n\n*${student}* was NOT accounted for at tonight's roll call at Marist Brothers Dete Boarding.\n\nPlease contact us immediately.\n\n📞 Boarding Office – Marist Brothers Dete`,

  discipline_notice: (student, offense, severity) =>
    `Dear Parent/Guardian,\n\n*${student}* has been issued a *${severity} discipline notice* at Marist Brothers Dete.\n\nOffense: ${offense}\n\nPlease visit the school at your earliest convenience to discuss this matter.\n\n_Marist Brothers Dete – Discipline Office_`,

  clinic_alert: (student, complaint) =>
    `Dear Parent/Guardian,\n\n*${student}* has been admitted to the Marist Brothers Dete School Clinic.\n\nComplaint: _${complaint}_\n\nThey are receiving care. We will keep you updated on their progress.\n\n📞 School Clinic – Marist Brothers Dete`,

  clinic_discharge: (student) =>
    `Dear Parent/Guardian,\n\n*${student}* has been *discharged* from the Marist Brothers Dete School Clinic and has returned to their dormitory.\n\n_Marist Brothers Dete – School Clinic_`,

  general: (student, message) =>
    `Dear Parent/Guardian,\n\nMessage regarding *${student}*:\n\n${message}\n\n_Marist Brothers Dete_`,
};