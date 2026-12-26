const heroImg = '/assets/aistudio/img_01_2005a67c.jpg';
const nursingImg = '/assets/aistudio/img_02_02df4e4a.jpg';
const pharmacyImg = '/assets/aistudio/img_03_8fca2653.jpg';
const emergencyImg = '/assets/aistudio/img_04_82e41362.jpg';
const anatomyImg = '/assets/aistudio/img_05_dd55a840.jpg';
const vitalsImg = '/assets/aistudio/img_06_acf50927.jpg';
const hydrationImg = '/assets/aistudio/img_07_ee7b9957.jpg';
const sleepImg = '/assets/aistudio/img_08_37d968a2.jpg';
const heartImg = '/assets/aistudio/img_09_e6aefa7f.jpg';
const brainImg = '/assets/aistudio/img_10_5dcc0639.jpg';
const cprImg = '/assets/aistudio/img_11_a3e2c566.jpg';
const classroomImg = '/assets/aistudio/img_12_762b3f24.jpg';
const studyImg = '/assets/aistudio/img_13_d1ccae4f.jpg';
import type {
  CourseImageKey,
  InPersonCourse,
  MedicalFact,
  MedicalSpecialty,
  OnlineCourse,
} from '../types';

export const CONTACT = {
  phoneDisplay: '0567807243',
  whatsappNumber: '970567807243',
  facebookUrl: 'https://www.facebook.com/learn.codes.CS?locale=ar_AR',
  instagramUrl: 'https://www.instagram.com/medicaschool/',
  instagramHandle: 'medicaschool',
  address: 'الرمال — مفترق التايلندي، عمارة الكاشف بجوار مطعم بستاشيو — الطابق الثالث',
  shortLocation: 'مفترق التايلندي — الرمال، عمارة الكاشف',
  lat: 31.52201,
  lng: 34.44786,
};

export function buildWhatsAppUrl(message?: string): string {
  const base = `https://wa.me/${CONTACT.whatsappNumber}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function buildCourseWhatsAppUrl(course: Pick<InPersonCourse, 'title' | 'date' | 'place'>): string {
  const msg = `مرحباً، أرغب في التسجيل في الدورة الوجاهية:\n• الدورة: ${course.title}\n• الموعد: ${course.date}\n• المكان: ${course.place}`;
  return buildWhatsAppUrl(msg);
}

export const HERO_IMAGE = heroImg;

export const COURSE_IMAGES: Record<CourseImageKey, string> = {
  nursing: nursingImg,
  pharmacy: pharmacyImg,
  emergency: emergencyImg,
  anatomy: anatomyImg,
};

export const INPERSON_COURSE_IMAGES: Record<CourseImageKey, string> = {
  nursing: vitalsImg,
  pharmacy: classroomImg,
  emergency: cprImg,
  anatomy: studyImg,
};

export const FACT_IMAGES: Record<MedicalFact['imageKey'], string> = {
  vitals: vitalsImg,
  hydration: hydrationImg,
  sleep: sleepImg,
  anatomy: anatomyImg,
  heart: heartImg,
  brain: brainImg,
  classroom: classroomImg,
  nursing: nursingImg,
  study: studyImg,
  cpr: cprImg,
  emergency: emergencyImg,
  pharmacy: pharmacyImg,
};

export const CATEGORY_SHORT_LABELS: Record<'all' | MedicalSpecialty, string> = {
  all: 'الكل',
  'التمريض والعناية السريرية': 'التمريض',
  'الصيدلة والمختبرات الطبية': 'الصيدلة',
  'الإسعافات الأولية والطوارئ': 'الطوارئ',
  'التشريح ووظائف الأعضاء': 'التشريح',
};

export const SPECIALTY_CARDS: {
  id: MedicalSpecialty;
  title: string;
  description: string;
  icon: 'nursing' | 'emergency' | 'pharmacy' | 'anatomy';
}[] = [
  {
    id: 'التمريض والعناية السريرية',
    title: 'التمريض والعناية السريرية',
    description: 'العلامات الحيوية، الحقن، العناية بالمريض وضبط العدوى.',
    icon: 'nursing',
  },
  {
    id: 'الإسعافات الأولية والطوارئ',
    title: 'الإسعافات الأولية والطوارئ',
    description: 'الإنعاش القلبي، التعامل مع الحروق والكسور والحالات الحرجة.',
    icon: 'emergency',
  },
  {
    id: 'الصيدلة والمختبرات الطبية',
    title: 'الصيدلة والمختبرات الطبية',
    description: 'أساسيات الأدوية، الجرعات، وقراءة التحاليل المخبرية.',
    icon: 'pharmacy',
  },
  {
    id: 'التشريح ووظائف الأعضاء',
    title: 'التشريح ووظائف الأعضاء',
    description: 'فهم مبسّط لأجهزة الجسم البشري والمصطلحات الطبية.',
    icon: 'anatomy',
  },
];

export const ONLINE_COURSES: OnlineCourse[] = [
  {
    id: 'online-nursing',
    title: 'أساسيات التمريض والعناية السريرية',
    category: 'التمريض والعناية السريرية',
    level: 'تأسيسي',
    units: '8 وحدات',
    description: 'مهارات التمريض اليومية، قياس العلامات الحيوية، وضبط العدوى داخل العيادات.',
    imageKey: 'nursing',
    lessonsPublished: false,
    lessons: [],
  },
  {
    id: 'online-pharmacy',
    title: 'علم الأدوية والتحاليل المخبرية',
    category: 'الصيدلة والمختبرات الطبية',
    level: 'متوسط',
    units: '6 وحدات',
    description: 'تصنيفات الأدوية والتداخلات الدوائية، مع أساسيات قراءة التحاليل الروتينية.',
    imageKey: 'pharmacy',
    lessonsPublished: false,
    lessons: [],
  },
  {
    id: 'online-emergency',
    title: 'الإسعافات الأولية وإدارة الطوارئ',
    category: 'الإسعافات الأولية والطوارئ',
    level: 'تطبيقي',
    units: '5 وحدات',
    description: 'خطوات التعامل مع الإصابات المفاجئة والاختناق والحروق والإنعاش الأولي.',
    imageKey: 'emergency',
    lessonsPublished: false,
    lessons: [],
  },
  {
    id: 'online-anatomy',
    title: 'التشريح ووظائف الأعضاء التطبيقية',
    category: 'التشريح ووظائف الأعضاء',
    level: 'مبتدئ',
    units: '7 وحدات',
    description: 'شرح بصري سلس لأجهزة الجسم البشري ووظائفها وأهم المصطلحات الطبية.',
    imageKey: 'anatomy',
    lessonsPublished: false,
    lessons: [],
  },
];

export const DEFAULT_INPERSON_COURSES: InPersonCourse[] = [
  {
    id: 'ip_nursing_clinical',
    title: 'التدريب العملي في التمريض السريري',
    category: 'التمريض والعناية السريرية',
    level: 'حضوري · عملي',
    date: 'السبت والاثنين · 10:00 صباحاً',
    place: CONTACT.shortLocation,
    seats: 20,
    description: 'تطبيق مباشر على قياس العلامات الحيوية، الحقن الوريدي والعضلي، وتبديل الضمادات داخل قاعة التدريب.',
    imageKey: 'nursing',
    imageUrl: '',
  },
  {
    id: 'ip_pharmacy_labs',
    title: 'ورشة قراءة التحاليل وصرف الأدوية',
    category: 'الصيدلة والمختبرات الطبية',
    level: 'حضوري · متوسط',
    date: 'الأحد والثلاثاء · 12:00 ظهراً',
    place: CONTACT.shortLocation,
    seats: 18,
    description: 'تدريب عملي على قراءة الوصفات الطبية وتحاليل CBC والوظائف الحيوية مع حالات تطبيقية واقعية.',
    imageKey: 'pharmacy',
    imageUrl: '',
  },
  {
    id: 'ip_emergency_cpr',
    title: 'دورة الإسعافات الأولية والإنعاش (CPR)',
    category: 'الإسعافات الأولية والطوارئ',
    level: 'حضوري · مكثف',
    date: 'الأربعاء والخميس · 11:00 صباحاً',
    place: CONTACT.shortLocation,
    seats: 16,
    description: 'محاكاة عملية لخطوات الإنعاش القلبي الرئوي، التعامل مع الاختناق والحروق، وتثبيت الإصابات الطارئة.',
    imageKey: 'emergency',
    imageUrl: '',
  },
  {
    id: 'ip_anatomy_applied',
    title: 'مختبر التشريح ووظائف الأعضاء التطبيقي',
    category: 'التشريح ووظائف الأعضاء',
    level: 'حضوري · تأسيسي',
    date: 'الاثنين والأربعاء · 2:00 مساءً',
    place: CONTACT.shortLocation,
    seats: 22,
    description: 'جلسات تفاعلية لفهم أجهزة الجسم البشري وربطها بالمصطلحات السريرية والفحص البدني الأساسي.',
    imageKey: 'anatomy',
    imageUrl: '',
  },
];

export const MEDICAL_INFO_TABS: { id: MedicalFact['category']; label: string }[] = [
  { id: 'general', label: 'معلومات عامة' },
  { id: 'anatomy', label: 'التشريح' },
  { id: 'nursing', label: 'التمريض' },
  { id: 'emergency', label: 'الطوارئ' },
  { id: 'pharmacy', label: 'الصيدلة' },
];

export const MEDICAL_FACTS: MedicalFact[] = [
  {
    id: 'fact-vitals',
    category: 'general',
    categoryLabel: 'معلومات عامة',
    stat: '36.5–37.5°م',
    question: 'ما هي المعدّلات الحيوية الطبيعية للبالغ؟',
    answer: 'الحرارة 36.5–37.5°م · النبض 60–100 · الأكسجين 95–100%',
    description: 'وضغط الدم الطبيعي أقل من 120/80 ملم زئبق. هذه القيم هي المرجع الأساسي لتقييم استقرار المريض عند الفحص الأولي.',
    imageKey: 'vitals',
  },
  {
    id: 'fact-hydration',
    category: 'general',
    categoryLabel: 'معلومات عامة',
    stat: '≈ 60%',
    question: 'كم يشكّل الماء من وزن جسم الإنسان البالغ؟',
    answer: 'قرابة 60% من وزن الجسم الكلي',
    description: 'الماء ضروري لنقل المغذيات وتنظيم حرارة الجسم ودعم وظائف الكليتين والحفاظ على التركيز والنشاط طوال اليوم.',
    imageKey: 'hydration',
  },
  {
    id: 'fact-sleep',
    category: 'general',
    categoryLabel: 'معلومات عامة',
    stat: '7–9 ساعات',
    question: 'كم ساعة نوم يحتاجها البالغ يومياً؟',
    answer: 'من 7 إلى 9 ساعات نوم متواصل ليلاً',
    description: 'النوم الكافي يقوّي الذاكرة والتركيز ويدعم كفاءة الجهاز المناعي وتوازن الهرمونات داخل الجسم.',
    imageKey: 'sleep',
  },
  {
    id: 'fact-bones',
    category: 'anatomy',
    categoryLabel: 'التشريح ووظائف الأعضاء',
    stat: '206 عظمة',
    question: 'كم عدد العظام في جسم الإنسان البالغ؟',
    answer: '206 عظمة في الهيكل العظمي الكامل',
    description: 'يولد الطفل بنحو 270 عظمة مرنة، ثم تلتحم تدريجياً مع النمو والتطوّر حتى تستقر عند 206 عظمة في البلوغ.',
    imageKey: 'anatomy',
  },
  {
    id: 'fact-heart',
    category: 'anatomy',
    categoryLabel: 'التشريح ووظائف الأعضاء',
    stat: '≈ 5 لتر/دقيقة',
    question: 'كم لتراً من الدم يضخ القلب في الدقيقة الواحدة؟',
    answer: 'حوالي 5 لترات كل دقيقة وقت الراحة',
    description: 'تنبض عضلة القلب قرابة 100,000 مرة يومياً لتوزيع الدم المحمّل بالأكسجين والغذاء إلى جميع أنسجة الجسم.',
    imageKey: 'heart',
  },
  {
    id: 'fact-brain',
    category: 'anatomy',
    categoryLabel: 'التشريح ووظائف الأعضاء',
    stat: '20% أكسجين',
    question: 'كم يستهلك الدماغ من أكسجين الجسم وطاقته؟',
    answer: 'قرابة 20% رغم أن وزنه 2% فقط',
    description: 'النشاط العصبي المستمر في الدماغ يجعل تغذيته بالأكسجين والغلوكوز أولوية حيوية لا تتوقف حتى أثناء النوم.',
    imageKey: 'brain',
  },
  {
    id: 'fact-wash',
    category: 'nursing',
    categoryLabel: 'التمريض والعناية',
    stat: '20 ثانية',
    question: 'ما هي المدة الصحيحة لغسل اليدين للوقاية من العدوى؟',
    answer: 'فرك اليدين بالماء والصابون لمدة 20 ثانية كاملة',
    description: 'غسل اليدين بالطريقة القياسية هو أكثر الإجراءات التمريضية فعالية لتقليل انتقال العدوى داخل العيادات والمستشفيات.',
    imageKey: 'classroom',
  },
  {
    id: 'fact-bp',
    category: 'nursing',
    categoryLabel: 'التمريض والعناية',
    stat: '5 دقائق راحة',
    question: 'كيف يُقاس ضغط الدم بطريقة تمريضية دقيقة؟',
    answer: 'بعد 5 دقائق راحة مع إسناد الظهر والذراع بمستوى القلب',
    description: 'تجنّب التحدّث أو عقد الساقين أثناء القياس، فكل تفصيل بسيط قد يرفع القراءة بشكل غير حقيقي.',
    imageKey: 'nursing',
  },
  {
    id: 'fact-rights',
    category: 'nursing',
    categoryLabel: 'التمريض والعناية',
    stat: '5 حقوق',
    question: 'ما هي قاعدة السلامة قبل إعطاء أي دواء للمريض؟',
    answer: 'التحقق من الحقوق الخمسة قبل كل جرعة',
    description: 'المريض الصحيح، الدواء الصحيح، الجرعة الصحيحة، الطريق الصحيح، والوقت الصحيح — خط الدفاع الأول لمنع الأخطاء الدوائية.',
    imageKey: 'study',
  },
  {
    id: 'fact-cpr',
    category: 'emergency',
    categoryLabel: 'الإسعافات والطوارئ',
    stat: '100–120/دقيقة',
    question: 'ما هو معدل ضغطات الإنعاش القلبي الرئوي (CPR) للبالغ؟',
    answer: '100 إلى 120 ضغطة/دقيقة بعمق 5–6 سم',
    description: 'حافظ على استقامة الذراعين والسماح للصدر بالارتداد الكامل بين كل ضغطة وأخرى لضمان تدفق الدم للدماغ والقلب.',
    imageKey: 'cpr',
  },
  {
    id: 'fact-burn',
    category: 'emergency',
    categoryLabel: 'الإسعافات والطوارئ',
    stat: '10–20 دقيقة',
    question: 'ما هو التصرف الفوري الصحيح عند حدوث حرق؟',
    answer: 'التبريد بماء بارد جارٍ لمدة 10–20 دقيقة',
    description: 'لا تستخدم الثلج المباشر، ولا تفتح الفقاعات، وتجنّب وضع المعجون أو الزيوت أو الدقيق على مكان الحرق.',
    imageKey: 'emergency',
  },
  {
    id: 'fact-stroke',
    category: 'emergency',
    categoryLabel: 'الإسعافات والطوارئ',
    stat: 'قاعدة FAST',
    question: 'كيف تتعرّف بسرعة على علامات الجلطة الدماغية؟',
    answer: 'تدلّي الوجه · ضعف الذراع · ثقل الكلام = إسعاف فوراً',
    description: 'كل دقيقة لها وزنها في إنقاذ أنسجة الدماغ؛ عند ظهور أي واحدة من هذه العلامات اطلب الطوارئ دون انتظار.',
    imageKey: 'brain',
  },
  {
    id: 'fact-abx',
    category: 'pharmacy',
    categoryLabel: 'الصيدلة والمختبرات',
    stat: 'بكتيريا فقط',
    question: 'متى تُستخدم المضادات الحيوية بشكل صحيح؟',
    answer: 'للعدوى البكتيرية فقط — ولا تعالج الفيروسات',
    description: 'لا تفيد المضادات في الإنفلونزا أو نزلات البرد، ويجب إتمام الكورس الموصوف من الطبيب لمنع مقاومة البكتيريا.',
    imageKey: 'pharmacy',
  },
  {
    id: 'fact-cbc',
    category: 'pharmacy',
    categoryLabel: 'الصيدلة والمختبرات',
    stat: 'CBC',
    question: 'ماذا يكشف تحليل صورة الدم الكاملة (CBC)؟',
    answer: 'كريات الدم الحمراء والبيضاء والهيموغلوبين والصفائح',
    description: 'يساعد التحليل في تقييم فقر الدم، مؤشرات الالتهاب والعدوى، وقدرة الدم على التخثّر ضمن الفحوصات الروتينية.',
    imageKey: 'heart',
  },
  {
    id: 'fact-storage',
    category: 'pharmacy',
    categoryLabel: 'الصيدلة والمختبرات',
    stat: 'جاف وبارد',
    question: 'أين يجب تخزين معظم الأدوية للحفاظ على فعاليتها؟',
    answer: 'في مكان جاف وبارد بعيد عن الحرارة والضوء',
    description: 'تجنّب حفظ الأدوية داخل الحمّام بسبب الرطوبة أو داخل السيارة تحت الشمس، والتزم بتعليمات التبريد المكتوبة على العبوة.',
    imageKey: 'study',
  },
];
