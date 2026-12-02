// Reads Indian bank / UPI transaction SMS. Pure logic, unit tested.
// Supports the common formats of SBI, HDFC, ICICI, Axis, Kotak and others plus UPI apps.

export type TxType = 'debit' | 'credit';
export type PayMethod = 'upi' | 'card' | 'netbanking' | 'cash' | 'other';

export interface ParsedSms {
  amount: number; // rupees
  type: TxType;
  method: PayMethod;
  merchant: string | null;
  account: string | null; // last digits of account / card
  ref: string | null;
  /** Bank name from the sender, e.g. "HDFC". */
  bank: string | null;
  /** True when the digits belong to a credit/debit card rather than a bank account. */
  isCard: boolean;
  /** Balance after this payment ("Avl Bal Rs 1,234"), if the SMS says. Not set for card limits. */
  balance: number | null;
  /** UPI ID of the other side, if the SMS shows one. */
  vpa: string | null;
}

const BANKS: [RegExp, string][] = [
  [/SBI/, 'SBI'],
  [/HDFC/, 'HDFC'],
  [/ICICI/, 'ICICI'],
  [/AXIS/, 'Axis'],
  [/KOTAK/, 'Kotak'],
  [/PNB/, 'PNB'],
  [/BOB|BARODA/, 'Bank of Baroda'],
  [/CANBNK|CANARA/, 'Canara'],
  [/UNION|UBOI/, 'Union Bank'],
  [/IDFC/, 'IDFC First'],
  [/YESB/, 'Yes Bank'],
  [/INDUS/, 'IndusInd'],
  [/PAYTM|PYTM/, 'Paytm Bank'],
  [/AIRBNK|AIRTEL/, 'Airtel Bank'],
  [/AUBANK|AUSFB/, 'AU Bank'],
  [/FEDBNK|FEDERAL/, 'Federal'],
  [/IDBI/, 'IDBI'],
  [/BOIIND|BKID/, 'Bank of India'],
  [/INDBNK|INDIAN/, 'Indian Bank'],
  [/CENTBK|CBOI/, 'Central Bank'],
  [/IOB/, 'IOB'],
  [/RBL/, 'RBL'],
  [/JUPITER/, 'Jupiter'],
  [/FIMONY|EPIFI/, 'Fi'],
  [/SLICE/, 'slice'],
  [/PHONPE|PHONEPE/, 'PhonePe'],
  [/GPAY|GOOGLEPAY/, 'Google Pay'],
];

/** "AD-HDFCBK-S" -> "HDFC". Unknown banks keep the sender code. */
export function bankFromSender(address: string): string | null {
  const a = address.toUpperCase().trim();
  const code = a.includes('-') ? a.split('-')[1] : a;
  if (!code) return null;
  for (const [re, name] of BANKS) if (re.test(code)) return name;
  return code;
}

const BALANCE =
  /\b(?:avl\.?\s*bal(?:ance)?|avbl\.?\s*bal(?:ance)?|available\s+bal(?:ance)?|a\/c\s+bal(?:ance)?|clear\s+bal(?:ance)?|bal(?:ance)?)\b\s*(?:is|:|-)?\s*(?:rs\.?|inr|₹)?\s*:?\s*([\d,]+(?:\.\d{1,2})?)/i;


/** Bank and payment senders look like "AD-HDFCBK", "VM-SBIUPI", "JM-ICICIT-S". Phone numbers are ignored. */
export function looksLikeBankSender(address: string): boolean {
  const a = address.toUpperCase().trim();
  if (/^\+?\d{6,}$/.test(a)) return false;
  return /^[A-Z]{2}-[A-Z0-9]{3,10}(-[A-Z])?$/.test(a) || /^[A-Z0-9]{5,10}$/.test(a);
}

const SKIP = [
  /\botp\b/i,
  /one[\s-]?time password/i,
  /\bwill be (debited|deducted|charged)\b/i,
  /\b(is|are) due\b|\bdue (date|on)\b|\bpayment due\b|\bmin(imum)? amt due\b/i,
  /\brequest(ed)?\b.*\b(collect|money)\b|\bhas requested\b/i,
  /\b(declined|failed|unsuccessful|reversed? due)\b/i,
  /\bmandate\b|\bautopay (set|registered|created)\b/i,
  /\boffer\b|\bcashback upto\b|\bpre-?approved\b|\bloan of\b|\bapply now\b/i,
];

const DEBIT = /\b(debited|spent|paid|sent|withdrawn|withdrawal|purchase|deducted|transferred|txn of|dr\b)/i;
const CREDIT = /\b(credited|received|deposited|refund(ed)?|cr\b)/i;

const AMOUNT = /(?:rs\.?|inr|₹)\s*([\d,]+(?:\.\d{1,2})?)/i;
// SBI style: "debited by 250.0" (no currency word)
const AMOUNT_BY = /\b(?:debited|credited)\s+by\s+([\d,]+(?:\.\d{1,2})?)/i;

function cleanMerchant(raw: string): string | null {
  let m = raw
    .replace(/\s+/g, ' ')
    .replace(/[.;,:-]+$/g, '')
    .trim();
  // VPA: keep the name part, e.g. "swiggy@icici" -> "swiggy"
  if (/^[\w.-]+@[\w.-]+$/.test(m)) m = m.split('@')[0];
  m = m.replace(/^(mr|mrs|ms|m\/s)\.?\s+/i, '');
  if (!m || m.length < 2 || /^\d+$/.test(m)) return null;
  if (/^(your|a\/c|ac|account|upi|ref|on|the)$/i.test(m)) return null;
  // Title-case shouty names: "SWIGGY LIMITED" -> "Swiggy Limited"
  if (m === m.toUpperCase()) m = m.toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());
  return m.slice(0, 40);
}

function findMerchant(body: string): string | null {
  const patterns: RegExp[] = [
    // "UPI/P2M/123456/SWIGGY" or "UPI/P2A/123/RAHUL KUMAR/..."
    /UPI\/P2[AM]\/\d+\/([^/\n]+?)(?:\/|\s+(?:Not|Avl|ref)|\.|$)/i,
    // ICICI: "; SWIGGY credited."
    /;\s*([A-Za-z0-9 .&'-]{2,40}?)\s+credited/i,
    // HDFC/Kotak: "To SWIGGY On 01/12" / "to swiggy@icici on 01-12"
    /\bto\s+(?:VPA\s+)?([A-Za-z0-9@ ._&'-]{2,60}?)\s+on\s+\d/i,
    // Card: "at AMAZON on 2026-12-01"
    /\bat\s+([A-Za-z0-9 ._&'*-]{2,40}?)\s+on\s+\d/i,
    // SBI: "trf to SWIGGY Refno"
    /\btrf to\s+([A-Za-z0-9 ._&'-]{2,40}?)\s+(?:ref|refno|on)\b/i,
    // Credits: "from RAHUL KUMAR on" / "by NAME"
    /\bfrom\s+(?:VPA\s+)?([A-Za-z0-9@ ._&'-]{2,60}?)\s+(?:on|ref|upi)\b/i,
    // Generic "towards NAME" / "Info: NAME"
    /\btowards\s+([A-Za-z0-9 ._&'-]{2,40}?)(?:\.|\s+on|\s+ref|$)/i,
    /\binfo:?\s*([A-Za-z0-9 ._&'/-]{2,40}?)(?:\.|\s+avl|\s+ref|$)/i,
  ];
  for (const p of patterns) {
    const m = body.match(p);
    if (m?.[1]) {
      const name = cleanMerchant(m[1]);
      // Our own account / bank names are not merchants.
      if (name && !/\b(bank|a\/?c|acct|account)\b/i.test(name)) return name;
    }
  }
  return null;
}

const MONEY_WORDS = /\b(a\/?c|acct|account|upi|card|txn|transaction|debit|credit|imps|neft|rtgs|transfer)/i;

/**
 * A bank SMS about money that Aysa could not turn into a payment.
 * Used to list "Bank SMS Aysa couldn't read" so nothing goes missing silently.
 */
export function isUnreadBankSms(address: string, body: string): boolean {
  if (!looksLikeBankSender(address)) return false;
  const text = body.replace(/\s+/g, ' ').trim();
  if (SKIP.some((r) => r.test(text))) return false;
  if (!/(?:rs\.?|inr|₹)\s*[\d,]+|\b(?:debited|credited)\s+(?:by|with|for)?\s*[\d,]+/i.test(text)) return false;
  if (!MONEY_WORDS.test(text)) return false;
  return parseBankSms(address, body) == null;
}

export function parseBankSms(address: string, body: string): ParsedSms | null {
  if (!looksLikeBankSender(address)) return null;
  const text = body.replace(/\s+/g, ' ').trim();
  if (SKIP.some((r) => r.test(text))) return null;

  const isDebit = DEBIT.test(text);
  const isCredit = CREDIT.test(text);
  if (!isDebit && !isCredit) return null;

  // Amount: first money value, but not the balance ("Avl Bal Rs 1,234").
  const beforeBalance = text.split(/\b(?:avl\.?\s*bal|available balance|avbl bal|bal:)/i)[0];
  const am = beforeBalance.match(AMOUNT) ?? beforeBalance.match(AMOUNT_BY);
  if (!am) return null;
  const amount = Number(am[1].replace(/,/g, ''));
  if (!isFinite(amount) || amount <= 0) return null;

  // Decide direction by which keyword comes first ("debited ... SWIGGY credited" is a debit).
  let type: TxType;
  if (isDebit && isCredit) {
    const d = text.search(DEBIT);
    const c = text.search(CREDIT);
    type = d <= c ? 'debit' : 'credit';
  } else {
    type = isDebit ? 'debit' : 'credit';
  }

  let method: PayMethod = 'other';
  if (/\bupi\b|\bvpa\b|@[a-z]+/i.test(text)) method = 'upi';
  else if (/\batm\b|cash withdrawal/i.test(text)) method = 'cash';
  else if (/\bcard\b/i.test(text)) method = 'card';
  else if (/\b(neft|imps|rtgs|net ?banking|ib)\b/i.test(text)) method = 'netbanking';

  const acc = text.match(/(a\/?c|acct|account|card)(?:\s*no\.?)?[^\d]{0,12}(\d{3,4})\b/i);
  const isCard = !!acc && /card/i.test(acc[1]);
  const bal = isCard || /avl\.?\s*lmt|available limit|credit limit/i.test(text) ? null : text.match(BALANCE);
  const balance = bal ? Number(bal[1].replace(/,/g, '')) : null;
  const vpa = text.match(/\b([a-z0-9][\w.-]{1,60}@[a-z]{2,20})\b/i);
  const ref = text.match(/(?:ref(?:\s*no)?|refno|utr|upi ref|upi)[\s:.#-]*(\d{6,})/i);

  return {
    amount: Math.round(amount * 100) / 100,
    type,
    method,
    merchant: findMerchant(text),
    account: acc ? acc[2] : null,
    ref: ref ? ref[1] : null,
    bank: bankFromSender(address),
    isCard,
    balance: balance != null && isFinite(balance) ? balance : null,
    vpa: vpa ? vpa[1].toLowerCase() : null,
  };
}
