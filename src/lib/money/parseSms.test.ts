import { test } from 'node:test';
import assert from 'node:assert/strict';
import { looksLikeBankSender, parseBankSms } from './parseSms.ts';

// Example messages in the shapes banks commonly use. Account numbers and names are made up.
const cases: { name: string; from: string; body: string; expect: Partial<ReturnType<typeof parseBankSms>> | null }[] = [
  {
    name: 'HDFC UPI sent',
    from: 'AD-HDFCBK',
    body: 'Sent Rs.250.00\nFrom HDFC Bank A/C *1234\nTo SWIGGY\nOn 01/12/26\nRef 433512345678\nNot You?\nCall 18002586161/SMS BLOCK UPI to 7308080808',
    expect: { amount: 250, type: 'debit', method: 'upi', merchant: 'Swiggy', account: '1234', ref: '433512345678' },
  },
  {
    name: 'SBI UPI debit',
    from: 'VM-SBIUPI',
    body: 'Dear UPI user A/C X5678 debited by 120.0 on date 01Dec26 trf to RAHUL KUMAR Refno 433598765432. If not u? call 1800111109. -SBI',
    expect: { amount: 120, type: 'debit', method: 'upi', merchant: 'Rahul Kumar', account: '5678' },
  },
  {
    name: 'ICICI debit with merchant credited',
    from: 'JM-ICICIT-S',
    body: 'ICICI Bank Acct XX123 debited for Rs 499.00 on 01-Dec-26; ZOMATO credited. UPI:433511112222. Call 18002662 for dispute. SMS BLOCK 123 to 9215676766.',
    expect: { amount: 499, type: 'debit', method: 'upi', merchant: 'Zomato', account: '123' },
  },
  {
    name: 'Axis UPI P2M',
    from: 'AX-AXISBK',
    body: 'INR 1,250.50 debited\nA/c no. XX4321\n01-12-26, 14:22:10\nUPI/P2M/433522223333/BIGBASKET\nNot you? SMS BLOCKUPI Cust ID to 919951860002\nAxis Bank',
    expect: { amount: 1250.5, type: 'debit', method: 'upi', merchant: 'Bigbasket', account: '4321' },
  },
  {
    name: 'Kotak UPI to VPA',
    from: 'BZ-KOTAKB',
    body: 'Sent Rs.80.00 from Kotak Bank AC X9876 to blinkit@hdfcbank on 01-12-26.UPI Ref 433533334444. Not you, https://kotak.com/KBANKT/Fraud',
    expect: { amount: 80, type: 'debit', method: 'upi', merchant: 'blinkit', account: '9876' },
  },
  {
    name: 'Card spend',
    from: 'VK-HDFCBK',
    body: 'Rs.2,999.00 spent on HDFC Bank Card x4455 at AMAZON PAY on 2026-12-01:19:20:11. Avl Lmt: Rs.45,000.00. Not you? Call 18002586161',
    expect: { amount: 2999, type: 'debit', method: 'card', merchant: 'Amazon Pay', account: '4455' },
  },
  {
    name: 'Salary credit',
    from: 'AD-SBIINB',
    body: 'Dear Customer, your A/c X5678 is credited with Rs.45,000.00 on 01Dec26 by NEFT from ACME PVT LTD Ref no 987654321. Avl Bal Rs.52,310.40 -SBI',
    expect: { amount: 45000, type: 'credit', method: 'netbanking', account: '5678' },
  },
  {
    name: 'UPI received',
    from: 'AD-HDFCBK',
    body: 'Received Rs.500.00 in your HDFC Bank A/c xx1234 from rahul@okaxis on 01-12-26. Ref 433544445555',
    expect: { amount: 500, type: 'credit', method: 'upi', merchant: 'rahul', account: '1234' },
  },
  {
    name: 'ATM withdrawal',
    from: 'AD-SBIINB',
    body: 'Dear Customer, Rs.2000 withdrawn at ATM S1AW012345 from A/c X5678 on 01Dec26. Avl Bal Rs.10,000 -SBI',
    expect: { amount: 2000, type: 'debit', method: 'cash', account: '5678' },
  },
  // Must be ignored
  { name: 'OTP', from: 'AD-HDFCBK', body: '123456 is the OTP for your transaction of Rs.250.00 at SWIGGY. Valid for 5 mins.', expect: null },
  { name: 'future debit', from: 'AD-HDFCBK', body: 'Rs.199.00 will be debited from your A/c XX1234 on 05-12-26 towards NETFLIX autopay.', expect: null },
  { name: 'card due', from: 'AD-HDFCBK', body: 'Your HDFC Bank Credit Card XX4455 bill of Rs.12,345 is due on 10-12-26. Min amt due Rs.620.', expect: null },
  { name: 'collect request', from: 'AD-HDFCBK', body: 'RAHUL has requested money of Rs.300 from you on UPI. Ignore if not known.', expect: null },
  { name: 'failed', from: 'AD-HDFCBK', body: 'Your UPI transaction of Rs.150.00 to SWIGGY has failed. Amount if debited will be refunded.', expect: null },
  { name: 'offer', from: 'AD-HDFCBK', body: 'Get a pre-approved loan of Rs.5,00,000 credited instantly! Apply now.', expect: null },
  { name: 'personal number', from: '+919876543210', body: 'Sent Rs.250 to you', expect: null },
];

for (const c of cases) {
  test(c.name, () => {
    const r = parseBankSms(c.from, c.body);
    if (c.expect === null) {
      assert.equal(r, null);
      return;
    }
    assert.ok(r, 'should parse');
    for (const [k, v] of Object.entries(c.expect)) {
      assert.equal((r as unknown as Record<string, unknown>)[k], v, `${k}`);
    }
  });
}

test('sender detection', () => {
  assert.equal(looksLikeBankSender('AD-HDFCBK'), true);
  assert.equal(looksLikeBankSender('JM-ICICIT-S'), true);
  assert.equal(looksLikeBankSender('9876543210'), false);
});

test('bank, balance, card and UPI ID', async () => {
  const { bankFromSender, isUnreadBankSms } = await import('./parseSms.ts');
  assert.equal(bankFromSender('AD-HDFCBK-S'), 'HDFC');
  assert.equal(bankFromSender('VM-SBIUPI'), 'SBI');
  const a = parseBankSms('VM-SBIUPI', 'Dear UPI user A/C X5678 debited by 120.0 on date 01Dec26 trf to RAHUL KUMAR Refno 433598765432. Avl Bal Rs 4,560.25 -SBI');
  assert.equal(a?.bank, 'SBI');
  assert.equal(a?.balance, 4560.25);
  assert.equal(a?.amount, 120);
  const card = parseBankSms('VK-HDFCBK', 'Rs.2,999.00 spent on HDFC Bank Card x4455 at AMAZON PAY on 2026-12-01:19:20:11. Avl Lmt: Rs.45,000.00.');
  assert.equal(card?.isCard, true);
  assert.equal(card?.balance, null);
  const k = parseBankSms('BZ-KOTAKB', 'Sent Rs.80.00 from Kotak Bank AC X9876 to blinkit@hdfcbank on 01-12-26.UPI Ref 433533334444.');
  assert.equal(k?.vpa, 'blinkit@hdfcbank');
  assert.equal(isUnreadBankSms('AD-HDFCBK', 'Your A/c XX1234 has a txn of INR 500 pending'), false); // "txn of" is read as a debit
  assert.equal(isUnreadBankSms('AD-XYZBNK', 'Amount INR 500 moved via IMPS on A/c XX1234'), true);
  assert.equal(isUnreadBankSms('AD-HDFCBK', 'Your OTP for txn of Rs 500 is 123456'), false);
});

test('card bills, investments, EMI, wallet, refunds and debit cards', () => {
  const hint = (from: string, body: string) => parseBankSms(from, body)?.hint ?? null;
  assert.equal(hint('VM-SBIUPI', 'Rs.12,500 debited from A/c XX1234 towards your Credit Card XX4455 payment. Ref 123456789'), 'Card bill');
  assert.equal(hint('AD-HDFCBK', 'Payment of Rs 12,500.00 received on your HDFC Bank Credit Card ending 4455. Thank you.'), 'Card bill');
  assert.equal(hint('AD-HDFCBK', 'Rs.5000 debited from A/c XX5678 for SIP ICICI Prudential Mutual Fund. Avl Bal Rs 20,000'), 'Investment');
  assert.equal(hint('VM-SBIUPI', 'Rs 1000 debited from A/c X1234 to ZERODHA BROKING Ref 998877665544'), 'Investment');
  assert.equal(hint('AD-HDFCBK', 'Rs.4,350 debited from A/c XX5678 for Loan EMI on 05-11-26. Avl Bal Rs 10,000'), 'EMI');
  assert.equal(hint('AD-PAYTMB', 'Rs.500 debited from A/c XX3333 to add money to Paytm Wallet. Ref 123456789'), 'Wallet');
  assert.equal(hint('AD-HDFCBK', 'Refund of Rs.499 credited to A/c XX5678 from AMAZON. Avl Bal Rs 10,499'), 'Refund');
  assert.equal(hint('AD-HDFCBK', 'Rs.250 sent from A/c XX5678 to SWIGGY Ref 123456789'), null);
  const dc = parseBankSms('AD-HDFCBK', 'Rs.800 spent on HDFC Bank Debit Card XX9911 at DMART on 2026-11-20. Avl Bal Rs 9,200');
  assert.equal(dc?.debitCard, true);
  assert.equal(dc?.isCard, false);
  assert.equal(dc?.balance, 9200);
});

test('shop and brand promotions are not money', () => {
  assert.equal(parseBankSms('VM-SNITCH', 'Rs.500 credited to your Snitch wallet! Use code NEW500, valid till Sunday.'), null);
  assert.equal(parseBankSms('AD-ONTIRA', 'Congrats! Rs 1000 cashback credited. Shop now at Ontira, flat 40% off.'), null);
  assert.equal(parseBankSms('JD-ATTIRA', 'Your order of Rs 1,499 has been received. Thank you for shopping!'), null);
  assert.equal(parseBankSms('650022', 'Rs 200 credited to your account'), null);
  assert.equal(parseBankSms('AD-650022', 'Rs 200 credited to A/c XX1234'), null);
  // A small bank Aysa does not know by name still counts when it names your account.
  assert.equal(parseBankSms('AX-SARASB', 'Rs.750 debited from A/c XX4411 on 02-12-26 UPI Ref 998877665544')?.amount, 750);
  // Real bank SMS still work.
  assert.equal(parseBankSms('VM-SBIUPI', 'Dear UPI user A/C X5678 debited by 120.0 on date 01Dec26 trf to RAHUL KUMAR Refno 433598765432')?.amount, 120);
});

test('who you paid and who paid you', () => {
  const who = (from: string, body: string) => parseBankSms(from, body)?.merchant ?? null;
  assert.equal(who('AD-HDFCBK', 'Rs.500 sent to RAHUL KUMAR on 02-12-26 from A/c XX5678. UPI Ref 433512345678'), 'Rahul Kumar');
  assert.equal(who('AD-HDFCBK', 'Rs.2000 received from PRIYA SHARMA on 02-12-26 in A/c XX5678. UPI Ref 433512345679'), 'Priya Sharma');
  assert.equal(who('VM-SBIINB', 'Your A/c XX4799 credited by Rs.1500 on 02Dec26 by ANIL VERMA. Ref 433512345670'), 'Anil Verma');
  assert.equal(who('AD-KOTAKB', 'Rs 350 credited to A/c XX8548. Info: UPI/CR/433512345671/SURESH YADAV/SBIN/okaxis'), 'Suresh Yadav');
  assert.equal(who('AD-CANBNK', 'Rs.40000 credited to A/c XX7373 NEFT Cr-HDFC0001234-ACME PRIVATE LTD-ref 998877'), 'Acme Private Ltd');
  assert.equal(who('AD-CANBNK', 'Rs.5000 debited from A/c XX373 and credited to A/c XX9581 via net banking. Ref 998877665544'), 'A/c ••9581');
  assert.equal(who('AD-KOTAKB', 'Sent Rs.80.00 from Kotak Bank AC X9876 to 9876543210@ybl on 01-12-26.UPI Ref 433533334444.'), '9876543210@ybl');
});

// Typical layouts of the user's banks (Kotak, Canara, SBI). Numbers and names are made up.
test('Kotak, Canara and SBI message layouts', () => {
  const k1 = parseBankSms('AD-KOTAKB-S', 'Sent Rs.35.00 from Kotak Bank AC X8548 to lalchandra@ybl on 02-12-26.UPI Ref 433512340001. Not you, kotak.com/KBANKT/Fraud');
  assert.equal(k1?.amount, 35); assert.equal(k1?.type, 'debit'); assert.equal(k1?.account, '8548'); assert.equal(k1?.bank, 'Kotak'); assert.equal(k1?.merchant, 'lalchandra');
  const k2 = parseBankSms('AD-KOTAKB-S', 'Received Rs.500.00 in your Kotak Bank AC X8548 from priya@okaxis on 02-12-26.UPI Ref:433512340002.');
  assert.equal(k2?.type, 'credit'); assert.equal(k2?.amount, 500); assert.equal(k2?.merchant, 'priya');
  const c1 = parseBankSms('JD-CANBNK-S', 'An amount of INR 5,000.00 has been DEBITED to your account XXX373 on 02/12/2026. Total Avail.bal INR 12,000.00. - Canara Bank');
  assert.equal(c1?.type, 'debit'); assert.equal(c1?.amount, 5000); assert.equal(c1?.account, '373'); assert.equal(c1?.balance, 12000); assert.equal(c1?.bank, 'Canara');
  const c2 = parseBankSms('JD-CANBNK-S', 'An amount of INR 40,000.00 has been CREDITED to your account XXX7373 on 01/12/2026 towards NEFT-ACME PRIVATE LTD. Total Avail.bal INR 52,601.00 - Canara Bank');
  assert.equal(c2?.type, 'credit'); assert.equal(c2?.amount, 40000); assert.equal(c2?.balance, 52601);
  const c3 = parseBankSms('JD-CANBNK-S', 'Rs.3,000.00 spent on your Canara Bank Credit Card XX7657 at AMAZON on 02-12-26. Avl Lmt Rs.47,000.00');
  assert.equal(c3?.isCard, true); assert.equal(c3?.balance, null); assert.equal(c3?.amount, 3000);
  const s1 = parseBankSms('VM-SBIUPI-S', 'Dear UPI user A/C X4799 debited by 500.0 on date 02Dec26 trf to SURAJ KUMAR SHAR Refno 433512340003. If not u? call 1800111109. -SBI');
  assert.equal(s1?.amount, 500); assert.equal(s1?.merchant, 'Suraj Kumar Shar'); assert.equal(s1?.account, '4799');
  const s2 = parseBankSms('VM-SBIUPI-S', 'Dear SBI UPI User, ur A/cX4799 credited by Rs500 on 02Dec26 by (Ref no 433512340004)');
  assert.equal(s2?.type, 'credit'); assert.equal(s2?.amount, 500); assert.equal(s2?.merchant, null);
  const s3 = parseBankSms('AX-SBIINB-S', 'Your A/C XXXXX4799 has a debit by transfer of Rs 1,200.00 on 02/12/26. Avl Bal Rs 28,801.00.-SBI');
  assert.equal(s3?.type, 'debit'); assert.equal(s3?.amount, 1200); assert.equal(s3?.balance, 28801);
});
