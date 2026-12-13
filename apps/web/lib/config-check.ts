// Which production settings are in place, for the admin overview. Only says
// whether each environment variable is set (never its value), except the two
// public site addresses, which are shown so a wrong domain is easy to spot.

export interface ConfigItem {
  id: string;
  /** What stops working without it, in [English, Korean]. */
  feature: [string, string];
  names: string[];
  ok: boolean;
  missing: string[];
}

const GROUPS: Omit<ConfigItem, "ok" | "missing">[] = [
  { id: "cron", feature: ["Scheduled jobs: Notes reminders every minute, daily plan and usage checks", "예약 작업: 1분마다 메모 알림, 매일 플랜·사용량 점검"], names: ["CRON_SECRET"] },
  { id: "push", feature: ["Notes reminder notifications", "메모 일정 알림(푸시)"], names: ["NOTES_VAPID_PUBLIC_KEY", "NOTES_VAPID_PRIVATE_KEY"] },
  { id: "email", feature: ["Emails: newsletter confirmation, consulting and beta notices, plan reminders", "이메일: 구독 확인, 상담·베타 알림, 플랜 변경 안내"], names: ["RESEND_API_KEY"] },
  { id: "paypal", feature: ["PayPal checkout for Starter and Pro", "Starter·Pro PayPal 결제"], names: ["PAYPAL_ENV", "PAYPAL_CLIENT_ID", "PAYPAL_CLIENT_SECRET", "PAYPAL_WEBHOOK_ID", "PAYPAL_STARTER_MONTHLY_PLAN_ID", "PAYPAL_STARTER_YEARLY_PLAN_ID", "PAYPAL_PRO_MONTHLY_PLAN_ID", "PAYPAL_PRO_YEARLY_PLAN_ID"] },
];

export function configChecks(env: Record<string, string | undefined> = process.env): ConfigItem[] {
  return GROUPS.map((group) => {
    const missing = group.names.filter((name) => !env[name]?.trim());
    return { ...group, ok: missing.length === 0, missing };
  });
}

/** Public addresses: the site should be https://tagworks.io, not a *.vercel.app address. */
export function publicAddresses(env: Record<string, string | undefined> = process.env) {
  const site = env.NEXT_PUBLIC_SITE_URL ?? "";
  const publisher = env.NEXT_PUBLIC_PUBLISHER_URL ?? "";
  return [
    { name: "NEXT_PUBLIC_SITE_URL", value: site, ok: /^https:\/\/tagworks\.io\/?$/.test(site) },
    { name: "NEXT_PUBLIC_PUBLISHER_URL", value: publisher, ok: /^https:\/\//.test(publisher) && !/\.vercel\.app/.test(publisher) },
  ];
}
