import { NotificationChannel, RecipientType, ShiftChangeType } from "@prisma/client";
import type { ChangeReason } from "./change-detection";
import { formatClock, formatTimeRange } from "@/lib/format-time";

type CustomerInfo = {
  name: string;
  preferredChannel: NotificationChannel;
};

type PersonInfo = { name: string; email: string };

type ShiftInfo = {
  dateLabel: string;
  startTime: string;
  endTime: string;
  customer: CustomerInfo;
  cleaner: PersonInfo;
};

const signOff = "Ystävällisin terveisin,\nSiivouspalvelu";
const SMS_SIGN_OFF = "Ystv. terveisin, Siivouspalvelu";

function smsBody(message: string): string {
  return `${message.trim()} ${SMS_SIGN_OFF}`;
}

export function buildNotificationBodies(
  changeType: ShiftChangeType,
  reason: ChangeReason,
  shift: ShiftInfo,
  options: { notifyCustomer: boolean; notifyCleaner: boolean }
): { recipientType: RecipientType; channel: NotificationChannel; body: string }[] {
  const out: { recipientType: RecipientType; channel: NotificationChannel; body: string }[] = [];

  const window = formatTimeRange(shift.startTime, shift.endTime);
  const startClock = formatClock(shift.startTime);
  const endClock = formatClock(shift.endTime);
  const customerChannel = shift.customer.preferredChannel;
  const customerName = shift.customer.name;
  const cleanerName = shift.cleaner.name;
  const dateLabel = shift.dateLabel;

  if (reason === "cancel" || changeType === "CANCEL") {
    if (options.notifyCustomer) {
      out.push({
        recipientType: "CUSTOMER",
        channel: customerChannel,
        body:
          customerChannel === "SMS"
            ? smsBody(
                `Hyvä ${customerName}, siivous ${dateLabel} klo ${window} on peruutettu. Pahoittelemme vaivaa — olemme yhteydessä uuden ajan sopimiseksi.`
              )
            : `Hyvä ${customerName},\n\nIlmoitamme, että ${dateLabel} sovittu siivous (${window}) on peruutettu.\n\nPahoittelemme tästä aiheutuvaa haittaa. Otamme teihin yhteyttä mahdollisimman pian uuden ajankohdan sopimiseksi.\n\n${signOff}`,
      });
    }
    return out;
  }

  if (reason === "insert") {
    if (options.notifyCustomer) {
      out.push({
        recipientType: "CUSTOMER",
        channel: customerChannel,
        body:
          customerChannel === "SMS"
            ? smsBody(
                `Hyvä ${customerName}, vahvistamme siivouksen ${dateLabel} klo ${window}. Siivoojanne: ${cleanerName}. Tervetuloa asiakkaaksemme! Kysyttävää? Vastaamme mielellämme.`
              )
            : `Hyvä ${customerName},\n\nVahvistamme ensimmäisen siivouksenne: ${dateLabel} klo ${window}.\n\nSiivoojanne on ${cleanerName}. Mikäli teillä on toiveita tai muutoksia, ottakaa yhteyttä.\n\n${signOff}`,
      });
    }
    if (options.notifyCleaner) {
      out.push({
        recipientType: "CLEANER",
        channel: "SMS",
        body: smsBody(
          `Hei ${cleanerName}, uusi vuoro ${dateLabel}: asiakas ${customerName}, klo ${window}. Vahvista tiedonanto sovelluksessa, kun olet lukenut tämän.`
        ),
      });
    }
    return out;
  }

  if (reason === "customer_change") {
    if (options.notifyCustomer) {
      out.push({
        recipientType: "CUSTOMER",
        channel: customerChannel,
        body:
          customerChannel === "SMS"
            ? smsBody(
                `Hyvä ${customerName}, vahvistamme siivouksen ${dateLabel} klo ${window}. Siivoojanne: ${cleanerName}.`
              )
            : `Hyvä ${customerName},\n\nVahvistamme teille sovitun siivouksen: ${dateLabel} klo ${window}.\n\nSiivoojanne on ${cleanerName}. Ota yhteyttä, jos teillä on kysyttävää.\n\n${signOff}`,
      });
    }
    if (options.notifyCleaner) {
      out.push({
        recipientType: "CLEANER",
        channel: "SMS",
        body: smsBody(
          `Hei ${cleanerName}, vuorolla ${dateLabel} asiakkaana on ${customerName}, klo ${window}. Vahvista tiedonanto sovelluksessa.`
        ),
      });
    }
    return out;
  }

  if (reason === "start_time" || reason === "cleaner_reassign" || changeType === "REASSIGN") {
    if (options.notifyCustomer) {
      const reassigned = reason === "cleaner_reassign" || changeType === "REASSIGN";
      if (reassigned) {
        out.push({
          recipientType: "CUSTOMER",
          channel: customerChannel,
          body:
            customerChannel === "SMS"
              ? smsBody(
                  `Hyvä ${customerName}, ${dateLabel} siivous (${window}) hoitaa ${cleanerName}. Kiitos luottamuksestanne — autamme tarvittaessa.`
                )
              : `Hyvä ${customerName},\n\nIlmoitamme, että ${dateLabel} sovittu siivous (${window}) toteuttaa ${cleanerName}.\n\nPalvelun laatu ja ehdot pysyvät ennallaan. Autamme mielellämme, jos teillä on kysyttävää.\n\n${signOff}`,
        });
      } else {
        out.push({
          recipientType: "CUSTOMER",
          channel: customerChannel,
          body:
            customerChannel === "SMS"
              ? smsBody(
                  `Hyvä ${customerName}, siivouksen ${dateLabel} uusi aloitusaika on klo ${startClock} (päättyy ${endClock}). Kiitos joustavuudestanne.`
                )
              : `Hyvä ${customerName},\n\nIlmoitamme siivouksen aikataulun päivityksestä: ${dateLabel} uusi aika on ${window}.\n\nKiitos ymmärryksestänne.\n\n${signOff}`,
        });
      }
    }
    if (options.notifyCleaner) {
      const intro = reassignedReason(reason, changeType)
        ? `Vuoro siirretty sinulle`
        : `Vuoron aika päivitetty`;
      out.push({
        recipientType: "CLEANER",
        channel: "SMS",
        body: smsBody(
          `Hei ${cleanerName}, ${intro}: ${customerName}, ${dateLabel} klo ${window}. Vahvista tiedonanto sovelluksessa.`
        ),
      });
    }
    return out;
  }

  if (reason === "end_time") {
    if (options.notifyCleaner) {
      out.push({
        recipientType: "CLEANER",
        channel: "SMS",
        body: smsBody(
          `Hei ${cleanerName}, vuoron päättymisaika päivitetty: ${customerName}, ${dateLabel} klo ${window} (loppuu ${endClock}). Vahvista tiedonanto sovelluksessa.`
        ),
      });
    }
  }

  return out;
}

function reassignedReason(
  reason: ChangeReason,
  changeType: ShiftChangeType
): boolean {
  return reason === "cleaner_reassign" || changeType === "REASSIGN";
}