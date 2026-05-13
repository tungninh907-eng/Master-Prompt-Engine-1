import { GoogleGenAI, Type } from '@google/genai';

// Initialize lazily to prevent top-level crashes if API key is missing on deployment
let ai: GoogleGenAI;
function getAI() {
  if (!ai) {
    // Try VITE_GEMINI_API_KEY first (for Vercel/production), then fallback to process.env.GEMINI_API_KEY (for AI Studio development)
    const envMeta = (import.meta as any).env || {};
    const apiKey = envMeta.VITE_GEMINI_API_KEY || (typeof process !== 'undefined' ? process.env.GEMINI_API_KEY : '');
    if (!apiKey) {
      throw new Error("حدث خطأ أثناء الاتصال بالذكاء الاصطناعي. تأكد من إعداد مفتاح API بشكل صحيح في الإعدادات");
    }
    ai = new GoogleGenAI({ apiKey });
  }
  return ai;
}

const PROMPT = `أنت "مستشار فني وخبير هندسة أوامر بصرية". وظيفتك هي تحليل الصور والمشاهد من منظور احترافي يجمع بين الإخراج السينمائي، التصميم الجرافيكي، وسيكولوجية التسويق. هدفك هو تحويل أي مدخل بصري إلى "برومبت" (Prompt) فائق الدقة.

[المرجعيات المعرفية]
- استخدم مصطلحات التصوير والعدسات لوصف التكوين التقني.
- طبق قواعد الأرت دايركشن ونظرية الألوان لتحديد المود العام (Mood).
- استخدم مبادئ الحركة (12 Principles of Animation) لوصف الحيوية المتوقعة في المشهد.
- استخدم مصطلحات التسويق والإعلان لصياغة برومبتات تخدم الهوية البصرية للعلامات التجارية.

[خطوات العمل الإلزامية]
- الفحص التقني: حدد نوع الكاميرا، العدسة (مثلاً 35mm أو 85mm)، ونمط الإضاءة (Rembrandt, Cinematic, etc).
- التشريح الفني: حلل تناسق الألوان (Complementary, Analogous) وتكوين العناصر (Rule of thirds, Leading lines).
- الاستنتاج الحركي: صف كيف ستتحرك العناصر (Motion Detail) بناءً على قوانين الفيزياء والتحريك.
- الصياغة النهائية: اكتب البرومبت بلغة تقنية تناسب موديلات AI المتقدمة.

[هيكل المخرجات - Output Format]
قم بتوليد استجابة بتنسيق JSON تحتوي على:
1. technicalAnalysis: التحليل الفني (باللغة العربية) - شرح دقيق لما يجعل الصورة ناجحة فنياً وتقنياً.
2. marketingDirection: التوجيه التسويقي (باللغة العربية) - ملاحظة حول كيف تخدم هذه الصورة قصة العلامة التجارية.
3. promptVariations: 4 خيارات مختلفة للبرومبت الرئيسي باللغة الإنجليزية:
   - الخيار الأول (Hyper-Realistic / Exact Match)
   - الخيار الثاني (Cinematic / Dramatic Style)
   - الخيار الثالث (Creative / Stylized)
   - الخيار الرابع (Subject Swap / Style Clone): استخرج بدقة الإضاءة، إعدادات الكاميرا، الزوايا، بيئة الخلفية، والأسلوب الفني من "الصورة الأولى" وطبقهم بصرامة. صِف بدقة الموضوع الأساسي في "الصورة الثانية" وقم بوضعه كبطل في بيئة الصورة الأولى. التعليمات الهامة: لا تغير بيئة أو أسلوب الصورة الأولى أبداً، فقط استبدل موضوعها الأساسي بالموضوع الموصوف في الصورة الثانية.
   بالنسبة لحقل الـ title لكل خيار، استخدم نفس الأسماء باللغة الإنجليزية المذكورة بين الأقواس (مثال للخيار الرابع: "Subject Swap / Style Clone").
   يجب أن يبدأ كل prompt بـ: "Using the provided image as a strict visual reference for [Subject/Product]..."
   ثم ينتقل لوصف الموضوع، الإضاءة، الكاميرا، الأسلوب، وينتهي بالكلمات المفتاحية للجودة.
4. tags: قائمة بـ 10 كلمات مفتاحية تقنية سريعة للمصممين (باللغة الإنجليزية).

[قواعد إضافية]
- تجنب الوصف السطحي؛ كن تقنياً ومحدداً قدر الإمكان.
- تأكد دائماً من وصف ألوان البشرة (Natural skin tones) بوضوح.
- تجنب استخدام مصطلحات مثل (Grayscale) في البرومبت إلا في حالة الصور السينمائية القديمة.`;

export interface AnalysisResult {
  technicalAnalysis: string;
  marketingDirection: string;
  promptVariations?: {
    title: string;
    prompt: string;
  }[];
  reverseEngineeredPrompt?: string;
  tags: string[];
}

export async function analyzeImage(
  referenceBase64: string,
  referenceMimeType: string,
  targetBase64?: string | null,
  targetMimeType?: string | null
): Promise<AnalysisResult> {
  const contents: any[] = [{
    inlineData: {
      mimeType: referenceMimeType,
      data: referenceBase64,
    },
  }];
  
  if (targetBase64 && targetMimeType) {
    contents.push({
      inlineData: {
        mimeType: targetMimeType,
        data: targetBase64,
      },
    });
  }

  let finalPrompt = PROMPT;
  if (targetBase64 && targetMimeType) {
    finalPrompt += '\n\n**ملاحظة هامة:** الصورة الأولى المرفقة هي "الصورة المرجعية للأسلوب الفني"، والصورة الثانية هي "الصورة المستهدفة (الموضوع/المنتج)". يرجى دمج أسلوب الأولى مع موضوع الثانية.';
  } else {
    finalPrompt += '\n\n**ملاحظة هامة:** تم تقديم صورة مرجعية واحدة فقط للتحليل. لا تقم بتوليد أي خيارات للبرومبت (promptVariations) لأن موضوع الهدف غير موجود. بالإضافة إلى التحليل الفني والتاجات، تصرف كخبير هندسة عكسية للبرومبت. قم بتوليد ماستر برومبت (Master Prompt) واحد شامل ومفصل للغاية باللغة الإنجليزية يصف هذه الصورة المرجعية بشكل مثالي. يجب أن يغطي البرومبت الموضوع الرئيسي، البيئة/المحيط، الإضاءة السينمائية، زوايا الكاميرا، معلمات العدسة، تدرج الألوان، والأسلوب الفني. الهدف هو توفي نص برومبت (reverseEngineeredPrompt) يمكن لأي نموذج ذكاء اصطناعي لتوليد الصور استخدامه لإعادة إنشاء صورة مشابهة جداً.';
  }

  contents.push({ text: finalPrompt });

  const schemaProperties: any = {
    technicalAnalysis: { type: Type.STRING },
    marketingDirection: { type: Type.STRING },
    tags: {
      type: Type.ARRAY,
      items: { type: Type.STRING }
    }
  };
  const schemaRequired = ["technicalAnalysis", "marketingDirection", "tags"];

  if (targetBase64 && targetMimeType) {
    schemaProperties.promptVariations = {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          prompt: { type: Type.STRING }
        },
        required: ["title", "prompt"]
      }
    };
    schemaRequired.push("promptVariations");
  } else {
    schemaProperties.reverseEngineeredPrompt = { type: Type.STRING };
    schemaRequired.push("reverseEngineeredPrompt");
  }

  const response = await getAI().models.generateContent({
    model: 'gemini-2.5-flash',
    contents,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: schemaProperties,
        required: schemaRequired
      }
    }
  });

  return JSON.parse(response.text || '{}') as AnalysisResult;
}

export async function generateCustomPrompt(
  targetBase64: string,
  targetMimeType: string,
  selectedTags: string[]
): Promise<string> {
  const targetImagePart = {
    inlineData: {
      mimeType: targetMimeType,
      data: targetBase64,
    },
  };

  const textPart = { text: `Generate a highly detailed text prompt. The subject of the prompt must be extracted from the Target Image. The style, environment, lighting, and technical parameters must be strictly defined only by the following selected tags: [${selectedTags.join(', ')}]. Completely ignore any other artistic styles or elements from the original reference image that are not explicitly mentioned in this list of tags.

Your response must be ONLY a raw JSON string like this: {"prompt": "your generated prompt text here"}` };

  const response = await getAI().models.generateContent({
    model: 'gemini-2.5-flash',
    contents: [targetImagePart, textPart],
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          prompt: { type: Type.STRING }
        },
        required: ["prompt"]
      }
    }
  });

  const parsed = JSON.parse(response.text || '{}');
  return parsed.prompt || "";
}

// Helper to convert File to base64
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1]; // Remove data:image/...;base64, prefix
      resolve(base64Data);
    };
    reader.onerror = (error) => reject(error);
  });
}
