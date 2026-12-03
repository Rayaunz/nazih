/*
 * مراقبة الأخطاء عبر Sentry — يُحمَّل أول شيء في server.js قبل أي مكتبة أخرى.
 *
 * يعمل فقط إذا وُجد المتغير SENTRY_DSN في Environment. بدونه، أو إذا تعذّر تحميل
 * المكتبة لأي سبب، يكمل الخادم عمله كما كان تماماً دون مراقبة.
 *
 * الخصوصية: لا تُرسل نصوص أسئلة الزوار ولا تسجيلاتهم ولا عناوينهم إلى Sentry.
 */
let Sentry = null;
const DSN = process.env.SENTRY_DSN || '';

if (DSN) {
  try {
    Sentry = require('@sentry/node');
    Sentry.init({
      dsn: DSN,
      environment: process.env.SENTRY_ENVIRONMENT || (process.env.RENDER ? 'production' : 'development'),
      release: process.env.RENDER_GIT_COMMIT || undefined,
      sendDefaultPii: false,
      // نسبة الطلبات التي يُقاس زمنها (0 يوقف القياس، 1 يقيس كل الطلبات)
      tracesSampleRate: Number(process.env.SENTRY_TRACES_RATE ?? 0.1),
      enableLogs: true,
      integrations: [
        // لا يُلتقط محتوى الطلبات (أسئلة الزوار وتسجيلاتهم الصوتية)
        Sentry.httpIntegration({ maxRequestBodySize: 'none' }),
        // التحذيرات والأخطاء المطبوعة في السجل تُرسل إلى Sentry كسجلات مرتبطة بالطلب
        Sentry.consoleLoggingIntegration({ levels: ['warn', 'error'] }),
      ],
    });
    // سطر واحد عند كل تشغيل: ظهوره في Sentry يؤكد أن الربط يعمل بعد كل نشر
    Sentry.logger.info('نزيه: بدأ الخادم', { node: process.version, commit: (process.env.RENDER_GIT_COMMIT || '').slice(0, 7) });
    console.log('🛰️  مراقبة الأخطاء (Sentry) مفعّلة');
  } catch (e) {
    Sentry = null;
    console.warn('Sentry: تعذّر التفعيل، الخادم يكمل بدونها —', e && e.message);
  }
}

/** يسجّل خطأً في Sentry إن كانت مفعّلة، ولا يرمي أي استثناء أبداً. */
function captureError(err, extra) {
  if (!Sentry) return;
  try { Sentry.captureException(err, extra ? { extra } : undefined); } catch { /* لا شيء */ }
}

module.exports = { captureError, enabled: () => !!Sentry };
