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
  /** True when the digits belong to a credit card (not a bank account or debit card). */
  isCard: boolean;
  /** Paid with a debit card: the money comes from a bank account of the same bank. */
  debitCard: boolean;
  /** Category the SMS wording itself points to: Card bill, Investment, EMI, Wallet, Refund. */
  hint: string | null;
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

/** True when the sender is a bank or payment app Aysa knows by name. */
export function isKnownBank(address: string): boolean {
  const a = address.toUpperCase().trim();
  const code = a.includes('-') ? a.split('-')[1] : a;
  return !!code && BANKS.some(([re]) => re.test(code));
}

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
  if (/^\+?\d+$/.test(a) || /^[A-Z]{2}-\d+(-[A-Z])?$/.test(a)) return false; // phone numbers and numeric short codes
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
  // Shop and brand promotions: "₹500 credited to your wallet, use code…", "flat 40% off", "voucher".
  /\b(sale|discount|coupon|voucher|promo ?code|use code|shop now|order now|buy now|% ?off|flat \d+|limited time|hurry|valid (till|until|upto)|super ?coins?|gift card)\b/i,
];

const DEBIT = /\b(debited|spent|paid|sent|withdrawn|withdrawal|purchase|deducted|transferred|txn of|dr\b|debit\b(?!\s*card))/i;
const CREDIT = /\b(credited|received|deposited|refund(ed)?|cr\b|credit\b(?!\s*(card|limit|score|bill)))/i;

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
  if (/^(rs|inr|₹)\.?\s*[\d,.]+$/i.test(m)) return null; // an amount, not a name
  if (/^(your|a\/c|ac|account|upi|ref|on|the|rs|inr|you|us|cash|neft|imps|rtgs|ib|net banking|mobile banking)$/i.test(m)) return null;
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
    // "UPI/CR/433512345678/RAHUL KUMAR/SBIN/..." (credits and debits in UPI narration)
    /UPI\/(?:CR|DR)\/\d+\/([^/\n]+?)(?:\/|\s+(?:Not|Avl|ref)|\.|$)/i,
    // NEFT/RTGS/IMPS narration: "NEFT Cr-HDFC0001234-RAHUL KUMAR-..." (name after the IFSC code)
    /\b(?:NEFT|RTGS|IMPS)\s*(?:Cr|Dr)?\s*[-/:]\s*[A-Z]{4}0[A-Z0-9]{6}\s*[-/]\s*([A-Za-z .&']{2,40}?)\s*(?:[-/]|$)/i,
    // "sent to NAME", "paid to NAME", "transferred to NAME"
    /\b(?:paid|sent|transferred|transfer)\s+to\s+(?:VPA\s+)?(?!(?:rs|inr)\b|(?:rs|inr)\.?\s*\d|₹|\d)([A-Za-z0-9@ ._&'-]{2,60}?)(?:\s+(?:on|ref|upi|via|using|from|a\/c|for)\b|\.|,|;|$)/i,
    // "received from NAME", "credited by NAME"
    /\b(?:received|credited|deposited)\s+(?:from|by)\s+(?:VPA\s+)?(?!(?:rs|inr)\b|(?:rs|inr)\.?\s*\d|₹|\d)([A-Za-z0-9@ ._&'-]{2,60}?)(?:\s+(?:on|ref|upi|via|in|to|into|a\/c)\b|\.|,|;|$)/i,
    // "... on 02Dec26 by ANIL VERMA." (who sent it, at the end)
    /\bby\s+(?!(?:rs|inr)\b|(?:rs|inr)\.?\s*\d|₹|\d)([A-Za-z][A-Za-z .&']{1,40}?)(?:\s+(?:on|ref|upi|via)\b|\.|,|;|$)/i,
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
  // Transfer to / from another account number: the second account named is the other side.
  const accs = [...body.matchAll(/(?:a\/?c|acct|account)(?:\s*no\.?)?[^\d]{0,12}(\d{3,4})\b/gi)].map((x) => x[1]);
  if (accs.length >= 2 && accs[1] !== accs[0]) return `A/c ••${accs[1]}`;
  return null;
}

const ACCOUNT_NO = /(a\/?c|acct|account|card)(?:\s*no\.?)?[^\d]{0,12}\d{3,4}\b/i;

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
  if (!isKnownBank(address) && !ACCOUNT_NO.test(text)) return false; // shop promotions are not missing payments
  return parseBankSms(address, body) == null;
}

const CARD_BILL_OUT =
  /credit ?card (bill|payment|dues|a\/?c)|towards (your )?(credit )?card|card ?bill|\bcc (bill|payment)\b|\bcred\b|cred club|billdesk.*card|card.*bill.*paid/i;
const CARD_BILL_IN = /payment (of|for)?.*(received|credited).*card|(received|credited).*payment.*card|card.*payment.*(received|credited)|thank you for (your )?payment/i;
const INVEST =
  /\b(sip|mutual ?fund|mf|zerodha|groww|upstox|kuvera|smallcase|angel ?one|paytm money|et money|indian clearing|iccl|nse clearing|cams|kfin ?tech|fixed deposit|recurring deposit|ppf|nps|coin by|dhan)\b|\bfd\b.*(open|book|creat)|\brd\b.*(instal|debit)/i;
const EMI = /\bemi\b|loan (repayment|instal|emi|a\/?c)|bajaj fin|home credit|tvs credit|hdb financ|\bnach\b.*loan|loan.*\bnach\b/i;
const WALLET = /\bwallet\b|upi ?lite|amazon pay balance|mobikwik|freecharge|add(ed)? money to/i;
const REFUND = /\b(refund(ed)?|reversal|reversed|cashback|chargeback)\b/i;

/** What kind of money this SMS is about, from its wording. */
export function hintFromText(text: string, type: TxType, isCard: boolean): string | null {
  if (type === 'credit') {
    if (REFUND.test(text)) return 'Refund';
    if (CARD_BILL_IN.test(text) || (isCard && /\bpayment\b/i.test(text))) return 'Card bill';
    if (INVEST.test(text) && /redeem|redemption|maturity|matured|withdraw/i.test(text)) return 'Investment';
    return null;
  }
  if (CARD_BILL_OUT.test(text) && !isCard) return 'Card bill';
  if (INVEST.test(text)) return 'Investment';
  if (EMI.test(text)) return 'EMI';
  if (WALLET.test(text)) return 'Wallet';
  return null;
}

export function parseBankSms(address: string, body: string): ParsedSms | null {
  if (!looksLikeBankSender(address)) return null;
  const text = body.replace(/\s+/g, ' ').trim();
  if (SKIP.some((r) => r.test(text))) return null;

  const isDebit = DEBIT.test(text);
  const isCredit = CREDIT.test(text);
  if (!isDebit && !isCredit) return null;
  // Senders that are not a bank Aysa knows (shops, brands) only count when the SMS names your
  // account or card number, like a real bank message does.
  if (!isKnownBank(address) && !ACCOUNT_NO.test(text)) return null;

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
  const onCard = !!acc && /card/i.test(acc[1]);
  const creditLimit = /avl\.?\s*lmt|available (credit )?limit|credit limit/i.test(text);
  // A card is a debit card when the SMS says so or shows a bank balance; otherwise treat it as a credit card.
  const debitCard = onCard && !creditLimit && (/debit card|\bdc\b/i.test(text) || (/\bavl\.?\s*bal|available bal/i.test(text) && !/credit card/i.test(text)));
  const isCard = onCard && !debitCard;
  const bal = isCard || creditLimit ? null : text.match(BALANCE);
  const balance = bal ? Number(bal[1].replace(/,/g, '')) : null;
  const vpa = text.match(/\b([a-z0-9][\w.-]{1,60}@[a-z]{2,20})\b/i);
  const ref = text.match(/(?:ref(?:\s*no)?|refno|utr|upi ref|upi)[\s:.#-]*(\d{6,})/i);

  return {
    amount: Math.round(amount * 100) / 100,
    type,
    method,
    // Who the money went to or came from; a UPI ID when the SMS shows no name.
    merchant: findMerchant(text) ?? (vpa ? vpa[1].toLowerCase() : null),
    account: acc ? acc[2] : null,
    ref: ref ? ref[1] : null,
    bank: bankFromSender(address),
    isCard,
    debitCard,
    hint: hintFromText(text, type, isCard),
    balance: balance != null && isFinite(balance) ? balance : null,
    vpa: vpa ? vpa[1].toLowerCase() : null,
  };
}
