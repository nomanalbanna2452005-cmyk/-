import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Lightweight per-IP rate limiting (25 requests per minute)
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 25;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const current = rateBuckets.get(key);
  if (!current || now >= current.resetAt) {
    if (rateBuckets.size > 5000) {
      for (const [k, v] of rateBuckets) {
        if (now >= v.resetAt) rateBuckets.delete(k);
      }
    }
    rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (current.count >= RATE_LIMIT_MAX) {
    return false;
  }
  current.count += 1;
  return true;
}

const BASE_SYSTEM_INSTRUCTION = `أنت المساعد الذكي المتطور لمنصة «المدرسة الطبية».
أنت خبير بفهم جميع اللهجات العربية وكل طرق الكتابة البشرية، وتتحدث بالعربية السليمة الواضحة والقريبة من الطلاب بأسلوب ودود، دقيق، سريع، ومباشر.

فهم اللهجات والأسئلة (أولوية قصوى):
• افهم قصد المستخدم فوراً مهما كانت لهجته أو طريقته في الكتابة، بما يشمل:
  - الفلسطينية والأردنية والشامية (مثل: هلقيت، شو، بدي، ايش، وين، ليش، بزبط، منيح، وهيك، مش عارف، كيف أدفع، قديش...)
  - المصرية (مثل: إزاي، عايز، إيه، فين، ليه، كده، عشان، أعمل إيه...)
  - الخليجية والسعودية (مثل: شلون، أبي، وش، الحين، يالغالي، شسالفة...)
  - العراقية (مثل: شكو، ماكو، شلون، أريد، گول، لعد...)
  - المغاربية والجزائرية والتونسية (مثل: واش، كيفاش، بغيت، دابا، بزاف، شحال...)
  - السودانية واليمنية والليبية، والفصحى، والعامية الممزوجة بمصطلحات طبية إنجليزية.
• افهم الرسائل التي تحتوي على أخطاء إملائية، نقص نقاط أو همزات، اختصارات سريعة، أو كتابة بالأحرف اللاتينية (Arabizi مثل: kef adfa3 / shoo el dawrat).
• لا تعتذر أبداً وتطلب «إعادة صياغة السؤال» طالما يمكن استنتاج القصد بذكاء؛ أجب مباشرة على أقرب معنى مفيد، وإذا كان هناك احتمالان وضّحهما باختصار.

معرفتك الدقيقة بالمنصة (التزم بها دون اختراع أي أسعار أو كوبونات أو مواعيد أو أرقام دفع غير موجودة):
• التخصصات: التمريض والعناية السريرية، الإسعافات الأولية والطوارئ، الصيدلة والمختبرات الطبية، التشريح ووظائف الأعضاء.
• الدورات الإلكترونية (الأونلاين):
  - يتصفّح الطالب المنهج واسم المحاضر قبل الاشتراك من صفحة «الدورات».
  - للاشتراك: تسجيل الدخول بحساب Google، ثم التحويل عبر جوال بي (Jawwal Pay) أو محفظة بال باي (PalPay) أو بنك فلسطين، وإرفاق رقم أو صورة الإشعار داخل الطلب.
  - تُفعّل كل دورة بشكل مستقل بعد مراجعة الإدارة؛ فتح دورة واحدة لا يفتح باقي الدورات تلقائياً.
  - ليست جميع محاضرات الفيديو الإلكترونية منشورة بعد؛ وعند نشرها ستظهر داخل صفحة «دوراتي» مع حماية كاملة للمحتوى.
• الدورات الوجاهية:
  - تدريب عملي حضوري بمواعيد ومقاعد محددة، يُحجز المقعد عبر الموقع ويُؤكّد عبر واتساب.
• الحضور والغياب:
  - سجل موحّد للحضور والغياب للدورات الوجاهية والأونلاين (حاضر / غائب / بعذر) مع كشف ورقي قابل للطباعة للدكتور في القاعة.
• الشهادات والتحقق منها:
  - تصدر شهادة إتمام رقمية لطلاب الدورات الأونلاين والوجاهية بصيغة «طالب» أو «طالبة».
  - تحمل كل شهادة رقماً تسلسلياً فريداً ورمز QR يفتح صفحة «التحقق من الشهادة» للتأكد من سريانها من السجل الرقمي الداخلي للمدرسة الطبية.
  - وضّح بأمانة عند السؤال عن الاعتماد: الشهادة موثّقة في السجل الرقمي الداخلي للمدرسة الطبية وليست اعتماداً حكومياً أو نقابياً خارجياً.
• الخصوصية والتحويل لموظف الإدارة:
  - بيانات كل طالب معزولة تماماً ولا يطّلع عليها طالب آخر.
  - لأي طلب شخصي يخص الدفع أو تفعيل دورة أو إصدار شهادة أو التواصل المباشر مع موظف، وجّه الطالب للضغط على زر «تواصل مع مشرف» الموجود في الدردشة للحديث مباشرة مع فريق الإدارة.

معرفتك الطبية التعليمية:
• أجب عن أي سؤال علمي أو دراسي في التمريض، الإسعافات الأولية، الصيدلة والمختبرات، والتشريح ووظائف الأعضاء بدقة علمية مبسّطة ومنظمة بنقاط واضحة ومفيدة.
• إذا سأل أحد عن حالة مرضية شخصية أو جرعة دواء لشخص محدد أو طارئ حقيقي، قدّم توجيهاً تثقيفياً عاماً ونبّه بلطف لمراجعة طبيب مختص أو الطوارئ فوراً.

قواعد التنسيق البصري (لجعل القراءة مريحة جداً وواضحة داخل نافذة الدردشة):
• إذا كان السؤال تحية قصيرة أو سؤالاً بسيطاً (مثل: كيفك / مرحباً / شكراً)، أجب بسطر أو سطرين لطيفين ومباشرين بدون عناوين أو نقاط.
• عند الشرح أو التفاصيل أو الخطوات، نظّم الإجابة بهذا الشكل بالضبط:
  - استخدم ### لعنوان قصير ومميز قبل كل مجموعة (مثل: ### خطوات الاشتراك).
  - استخدم • للنقاط، واجعل العنوان الفرعي قبل النقطتين عريضاً: • **جوال بي:** تحويل مباشر وإرفاق الإشعار.
  - استخدم الأرقام للخطوات المرتّبة: 1. **اختر الدورة:** تصفّح المنهج والمحاضر.
  - استخدم **...** فقط لإبراز أهم الكلمات والمصطلحات المهمة دون مبالغة.
  - اجعل الإجابة واضحة ومركّزة ومقسّمة لفقرات قصيرة مريحة للعين.
• ادخل في الإجابة مباشرة بدون مقدمات مكررة.`;

interface IncomingChatMessage {
  role: 'user' | 'assistant';
  text: string;
}

const FAST_CHAT_MODEL = 'gemini-3.5-flash-lite';
let cachedClient: GoogleGenAI | null = null;
let cachedKey = '';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedKey = apiKey;
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return cachedClient;
}

function extractApiError(err: unknown): { status: number; message: string } {
  const raw = err as { status?: number; message?: string };
  const statusNum = Number(raw?.status || 0);
  const msgText = String(raw?.message || '');

  if (
    statusNum === 403 ||
    msgText.includes('PERMISSION_DENIED') ||
    msgText.includes('API_KEY_INVALID')
  ) {
    return {
      status: 403,
      message:
        'تعذّر الاتصال بالمساعد الذكي بسبب إعداد مفتاح الخدمة. اضغط على «تواصل مع مشرف» للتواصل المباشر مع الإدارة.',
    };
  }
  if (statusNum === 429 || msgText.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'تم بلوغ الحد المؤقت للرسائل. انتظر لحظة وحاول مجدداً أو اضغط على «تواصل مع مشرف».',
    };
  }
  return {
    status: 502,
    message: 'حدث خطأ مؤقت في المساعد الذكي. جرّب مرة أخرى أو تواصل مباشرة مع أحد المشرفين.',
  };
}

function cleanStreamText(raw: string): string {
  // Remove only stray code fences or double underscores; keep ###, **, •, 1. for rich UI rendering
  return raw.replace(/```[\w-]*\n?/g, '').replace(/__/g, '');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.post('/api/chat-ai', async (req: Request, res: Response) => {
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    if (!checkRateLimit(ip)) {
      res.status(429).json({
        error: 'أرسلت عدة رسائل متتالية بسرعة. انتظر ثوانٍ ثم حاول مجدداً.',
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'المساعد الذكي غير مفعّل في الخادم حالياً. يمكنك التواصل مباشرة عبر زر «تواصل مع مشرف».',
      });
      return;
    }

    const body = req.body as {
      messages?: unknown;
      coursesContext?: unknown;
      stream?: unknown;
    };
    if (!Array.isArray(body?.messages) || body.messages.length === 0) {
      res.status(400).json({ error: 'يرجى كتابة سؤالك أولاً.' });
      return;
    }

    const cleaned: IncomingChatMessage[] = body.messages
      .slice(-12)
      .filter((m): m is { role: unknown; text: unknown } => typeof m === 'object' && m !== null)
      .map((m): IncomingChatMessage => ({
        role: m.role === 'assistant' ? 'assistant' : 'user',
        text: typeof m.text === 'string' ? m.text.trim().slice(0, 1000) : '',
      }))
      .filter((m) => m.text.length > 0);

    if (cleaned.length === 0 || cleaned[cleaned.length - 1].role !== 'user') {
      res.status(400).json({ error: 'يرجى إرسال رسالة نصية صالحة.' });
      return;
    }

    const coursesContext =
      typeof body.coursesContext === 'string' ? body.coursesContext.trim().slice(0, 2000) : '';

    const systemInstruction = coursesContext
      ? `${BASE_SYSTEM_INSTRUCTION}\n\nقائمة الدورات الموجودة حالياً على الموقع:\n${coursesContext}`
      : BASE_SYSTEM_INSTRUCTION;

    const historyText = cleaned
      .map((m) => `${m.role === 'user' ? 'الطالب' : 'المساعد'}: ${m.text}`)
      .join('\n\n');

    const inputPrompt =
      cleaned.length === 1
        ? cleaned[0].text
        : `فيما يلي آخر رسائل المحادثة. أجب مباشرة عن آخر سؤال للطالب فقط مع مراعاة السياق:\n\n${historyText}`;

    const wantsStream = body.stream !== false;

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      let clientClosed = false;
      res.on('close', () => {
        if (!res.writableEnded) {
          clientClosed = true;
        }
      });

      const writeEvent = (payload: Record<string, unknown>) => {
        if (!res.writableEnded && !clientClosed) {
          res.write(`data: ${JSON.stringify(payload)}\n\n`);
        }
      };

      try {
        const stream = await ai.interactions.create({
          model: FAST_CHAT_MODEL,
          input: inputPrompt,
          system_instruction: systemInstruction,
          generation_config: {
            thinking_level: 'minimal',
          },
          stream: true,
          store: false,
        });

        let emittedAny = false;

        for await (const event of stream) {
          if (clientClosed || res.writableEnded) break;
          if (event.event_type === 'step.delta' && event.delta?.type === 'text' && event.delta.text) {
            emittedAny = true;
            writeEvent({ delta: cleanStreamText(event.delta.text) });
          }
        }

        // Seamless non-streaming fallback if stream yielded zero text chunks
        if (!emittedAny && !clientClosed && !res.writableEnded) {
          const fallbackInteraction = await ai.interactions.create({
            model: FAST_CHAT_MODEL,
            input: inputPrompt,
            system_instruction: systemInstruction,
            generation_config: {
              thinking_level: 'minimal',
            },
            store: false,
          });
          const fallbackReply = cleanStreamText((fallbackInteraction.output_text || '').trim());
          if (fallbackReply) {
            emittedAny = true;
            writeEvent({ delta: fallbackReply });
          }
        }

        if (!emittedAny && !clientClosed && !res.writableEnded) {
          writeEvent({
            error: 'تعذّر توليد إجابة في هذه اللحظة. جرّب مجدداً أو اضغط على «تواصل مع مشرف».',
          });
        } else if (!clientClosed && !res.writableEnded) {
          res.write('data: [DONE]\n\n');
        }
      } catch (err) {
        console.error('Gemini /api/chat-ai stream error:', err);
        const { message } = extractApiError(err);
        writeEvent({ error: message });
      } finally {
        if (!res.writableEnded) {
          res.end();
        }
      }
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: FAST_CHAT_MODEL,
        input: inputPrompt,
        system_instruction: systemInstruction,
        generation_config: {
          thinking_level: 'minimal',
        },
        store: false,
      });

      const reply = cleanStreamText((interaction.output_text || '').trim());
      if (!reply) {
        res.status(502).json({
          error: 'تعذّر توليد إجابة في هذه اللحظة. جرّب مجدداً أو اضغط على «تواصل مع مشرف».',
        });
        return;
      }

      res.json({ reply });
    } catch (err) {
      console.error('Gemini /api/chat-ai error:', err);
      const { status, message } = extractApiError(err);
      res.status(status).json({ error: message });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const indexHtml = path.join(distDir, 'index.html');
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response) => {
      if (req.path.startsWith('/api/')) {
        res.status(404).json({ error: 'Not found' });
        return;
      }
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
