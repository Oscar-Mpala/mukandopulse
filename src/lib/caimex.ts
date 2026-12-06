const BASE_URL = '/api/caimex';
const API_KEY = import.meta.env.VITE_CAIMEX_API_KEY;

export interface MemberEntry {
  name: string;
  usdPaid: number;
  zigPaid: number;
  status: 'Paid' | 'Partial' | 'Missed' | 'Unverified';
  notes: string;
}

export interface AuditFlag {
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

export interface LedgerAudit {
  roundTitle: string;
  expectedPerMemberUsd: number;
  totalUsdCollected: number;
  totalZigCollected: number;
  members: MemberEntry[];
  flags: AuditFlag[];
  whatsappSummary: string;
  safetyNotice: string;
}

export const SAMPLE_WHATSAPP_CHAT = `[01/12, 08:14] Tendai Moyo (Treasurer): Morning team! December round is open, $50 USD per person due by Friday 5pm. EcoCash or cash to me.
[01/12, 09:02] Chipo Ndlovu: Ndaisa $50 USD via EcoCash just now, ref EC26120199.
[02/12, 11:45] Farai Gumbo: Sent ZiG 1,350 (equivalent to $50 at 27) to your number Tendai.
[03/12, 14:20] Rumbidzai Dube: Ndine $30 USD chete nhasi, ndichapedzisa $20 neMonday.
[04/12, 16:10] Farai Gumbo: Actually please ignore my earlier text, I only sent ZiG 675 ($25), sending the rest tomorrow.
[05/12, 10:05] Kudzai Banda: Paid $50 cash to Tinashe at work yesterday.
[05/12, 17:30] Tendai Moyo (Treasurer): Guys still waiting on Tariro and Kudzai!`;

export const SAMPLE_LEDGER_AUDIT: LedgerAudit = {
  roundTitle: 'December Mukando Round ($50 Target)',
  expectedPerMemberUsd: 50,
  totalUsdCollected: 130,
  totalZigCollected: 675,
  members: [
    { name: 'Tendai Moyo', usdPaid: 50, zigPaid: 0, status: 'Paid', notes: 'Treasurer contribution' },
    { name: 'Chipo Ndlovu', usdPaid: 50, zigPaid: 0, status: 'Paid', notes: 'EcoCash ref EC26120199' },
    { name: 'Farai Gumbo', usdPaid: 0, zigPaid: 675, status: 'Partial', notes: 'Amended from ZiG 1,350 to ZiG 675 (~$25); $25 due' },
    { name: 'Rumbidzai Dube', usdPaid: 30, zigPaid: 0, status: 'Partial', notes: '$30 paid; $20 due Monday' },
    { name: 'Kudzai Banda', usdPaid: 0, zigPaid: 0, status: 'Unverified', notes: '$50 cash via Tinashe unconfirmed' },
    { name: 'Tariro', usdPaid: 0, zigPaid: 0, status: 'Missed', notes: 'No payment recorded' },
  ],
  flags: [
    {
      severity: 'high',
      title: 'Unverified Third-Party Cash (Kudzai Banda)',
      detail: 'Handed $50 cash to Tinashe rather than Treasurer Tendai; still marked unpaid.',
    },
    {
      severity: 'medium',
      title: 'Amended ZiG Amount (Farai Gumbo)',
      detail: 'Corrected from ZiG 1,350 ($50) to ZiG 675 ($25). Verify EcoCash/InnBucks receipt.',
    },
    {
      severity: 'low',
      title: 'Pending Balances',
      detail: 'Rumbidzai owes $20 USD (due Monday); Tariro has not paid.',
    },
  ],
  whatsappSummary:
    '*MUKANDOPULSE — DEC ROUND*\nCollected: $130 USD + ZiG 675\nPaid: Chipo ($50), Tendai ($50)\nPartial: Rumbidzai ($30 paid, $20 Mon), Farai (ZiG 675 paid, ~$25 due)\nVerify: Confirm Kudzai $50 cash via Tinashe; remind Tariro ($50 due).',
  safetyNotice:
    'Sample/AI audit only — verify mobile money refs and cash receipts before payouts.',
};

const SYSTEM_PROMPT = `You are MukandoPulse, an AI financial auditor for Zimbabwean savings clubs (mukando).
Parse raw WhatsApp chat logs in English, Shona, Ndebele, or mixed slang.
Keep each note and flag detail concise (under 15 words).
Extract each member's USD and ZiG contributions, spot discrepancies or unverified cash handovers, and write a concise WhatsApp summary.
Respond ONLY with valid JSON matching this exact structure:
{
  "roundTitle": "string",
  "expectedPerMemberUsd": number,
  "totalUsdCollected": number,
  "totalZigCollected": number,
  "members": [
    { "name": "string", "usdPaid": number, "zigPaid": number, "status": "Paid" | "Partial" | "Missed" | "Unverified", "notes": "string" }
  ],
  "flags": [
    { "severity": "high" | "medium" | "low", "title": "string", "detail": "string" }
  ],
  "whatsappSummary": "string",
  "safetyNotice": "string"
}`;

export async function runLiveCaimexAudit(chatText: string): Promise<LedgerAudit> {
  if (import.meta.env.DEV && (!API_KEY || API_KEY.trim() === '')) {
    throw new Error('Missing VITE_CAIMEX_API_KEY in .env.local.');
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (import.meta.env.DEV && API_KEY && API_KEY.trim() !== '') {
    headers.Authorization = `Bearer ${API_KEY.trim()}`;
  }

  const response = await fetch(`${BASE_URL}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: 'caimex/auto',
      response_format: { type: 'json_object' },
      temperature: 0.2,
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: `Audit this WhatsApp mukando chat:\n\n${chatText}` },
      ],
    }),
  });

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      `Proxy returned ${contentType || 'non-JSON'} (HTTP ${response.status}) — Edge Function did not intercept.`
    );
  }

  const payload = await response.json();

  if (!response.ok) {
    const msg = payload?.error?.message || payload?.message || `HTTP ${response.status}`;
    throw new Error(`CAIMEx API error (${response.status}): ${msg}`);
  }

  const content = payload?.choices?.[0]?.message?.content;
  if (!content) {
    const reason = payload?.choices?.[0]?.finish_reason || 'unknown';
    throw new Error(`CAIMEx returned empty content (finish_reason: ${reason}).`);
  }

  const cleaned = content.replace(/^```json\s*|\s*```$/g, '').trim();
  return JSON.parse(cleaned) as LedgerAudit;
}