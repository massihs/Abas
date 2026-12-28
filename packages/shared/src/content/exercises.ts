export type ExerciseCategory = 'breath' | 'meditation' | 'relaxation' | 'emotion' | 'anxiety' | 'reflection';
export const EXERCISE_CATEGORIES: Record<ExerciseCategory, string> = {
  breath: 'تنفس', meditation: 'مراقبه', relaxation: 'رهاسازی بدن', emotion: 'هوش هیجانی', anxiety: 'اضطراب و استرس', reflection: 'خودکاوی',
};

export interface BreathPhase { label: 'دم' | 'نگه دارید' | 'بازدم' | 'مکث'; seconds: number; size: 0 | 1 }
export type Prompt =
  | { type: 'text'; q: string; hint?: string }
  | { type: 'choice'; q: string; options: string[] }
  | { type: 'scale'; q: string; low: string; high: string };

export type ExerciseBody =
  | { type: 'breath'; phases: BreathPhase[]; rounds: number }
  | { type: 'guided'; steps: { text: string; seconds: number }[]; audio?: string }
  | { type: 'reflect'; prompts: Prompt[]; closing: string };

export interface Exercise { id: string; title: string; category: ExerciseCategory; minutes: number; summary: string; about: string; body: ExerciseBody }

const breath = (inn: number, hold: number, out: number, rest: number): BreathPhase[] =>
  ([
    { label: 'دم', seconds: inn, size: 1 }, { label: 'نگه دارید', seconds: hold, size: 1 },
    { label: 'بازدم', seconds: out, size: 0 }, { label: 'مکث', seconds: rest, size: 0 },
  ] as BreathPhase[]).filter((p) => p.seconds > 0);

export const EXERCISES: Exercise[] = [
  { id: 'coherent', title: 'تنفس هماهنگ', category: 'breath', minutes: 5, summary: 'پنج شماره دم، پنج شماره بازدم',
    about: 'ریتمی یکنواخت که در هر زمان از روز می‌شود تمرینش کرد. اگر پنج شماره طولانی است، آرام‌تر و کوتاه‌تر نفس بکشید.',
    body: { type: 'breath', phases: breath(5, 0, 5, 0), rounds: 30 } },
  { id: 'long-exhale', title: 'بازدم بلند', category: 'breath', minutes: 3, summary: 'بازدمی کشیده‌تر از دم برای لحظه‌های پرتنش',
    about: 'وقتی بازدم از دم طولانی‌تر باشد، بدن آسان‌تر به حالت آرامش برمی‌گردد. شانه‌ها را رها کنید.',
    body: { type: 'breath', phases: breath(4, 0, 6, 0), rounds: 18 } },
  { id: 'box', title: 'تنفس مربعی', category: 'breath', minutes: 4, summary: 'چهار مرحله‌ی چهار شماره‌ای',
    about: 'دم، نگه داشتن، بازدم و مکث؛ هر کدام چهار شماره. اگر نگه داشتن نفس آزارتان می‌دهد، «بازدم بلند» را انتخاب کنید.',
    body: { type: 'breath', phases: breath(4, 4, 4, 4), rounds: 15 } },
  { id: 'four-seven-eight', title: 'تنفس ۴-۷-۸', category: 'breath', minutes: 2, summary: 'همراه شب، پیش از خواب',
    about: 'چهار شماره دم، هفت شماره نگه داشتن و هشت شماره بازدم. اگر سرگیجه گرفتید، به تنفس عادی برگردید.',
    body: { type: 'breath', phases: breath(4, 7, 8, 0), rounds: 6 } },

  { id: 'mindful-five', title: 'پنج دقیقه حضور', category: 'meditation', minutes: 5, summary: 'مراقبه‌ی کوتاه ذهن‌آگاهی',
    about: 'تمرینی برای توجه کردن بدون قضاوت. حواس‌پرتی بخشی از تمرین است، نه نشانه‌ی شکست.',
    body: { type: 'guided', audio: 'open-breath', steps: [
      { text: 'راحت بنشینید. کف پاها روی زمین، دست‌ها روی ران‌ها.', seconds: 25 },
      { text: 'اگر دوست دارید چشم‌ها را ببندید، یا نگاهتان را به نقطه‌ای روی زمین بسپارید.', seconds: 25 },
      { text: 'توجهتان را به نفس بیاورید. لازم نیست تغییرش دهید؛ فقط تماشایش کنید.', seconds: 45 },
      { text: 'ببینید نفس را کجا واضح‌تر حس می‌کنید: نوک بینی، سینه یا شکم.', seconds: 45 },
      { text: 'اگر فکری آمد، آرام بگویید «فکر» و به نفس بعدی برگردید.', seconds: 60 },
      { text: 'هر بازگشت، خودِ تمرین است.', seconds: 50 },
      { text: 'حالا صداهای اطراف را هم به این فضا راه بدهید.', seconds: 30 },
      { text: 'یک نفس عمیق‌تر بکشید. انگشت‌ها را تکان دهید و آرام برگردید.', seconds: 20 },
    ] } },
  { id: 'body-scan', title: 'اسکن بدن', category: 'meditation', minutes: 7, summary: 'سفری آهسته از پا تا سر',
    about: 'توجه را بخش به بخش در بدن می‌گردانیم. اگر توجه به جایی از بدن ناخوشایند بود، از آن بگذرید.',
    body: { type: 'guided', audio: 'warm-horizon', steps: [
      { text: 'دراز بکشید یا راحت بنشینید. سنگینی بدن را به زمین بسپارید.', seconds: 35 },
      { text: 'توجهتان را به کف پاها ببرید. گرما، سرما یا فشار؛ هرچه هست.', seconds: 45 },
      { text: 'ساق‌ها و زانوها. لازم نیست چیزی را عوض کنید.', seconds: 45 },
      { text: 'ران‌ها و لگن. جایی را که بدن به زمین تکیه داده حس کنید.', seconds: 45 },
      { text: 'شکم. بالا و پایین رفتنش را با هر نفس دنبال کنید.', seconds: 50 },
      { text: 'سینه و پشت. اگر گرفتگی هست، نفس را به همان‌جا بفرستید.', seconds: 50 },
      { text: 'شانه‌ها، بازوها و کف دست‌ها.', seconds: 45 },
      { text: 'گردن، فک و پیشانی. فاصله‌ای کوچک میان دندان‌ها بگذارید.', seconds: 45 },
      { text: 'حالا همه‌ی بدن را یکجا حس کنید؛ یک کلِ در حال نفس کشیدن.', seconds: 60 },
    ] } },
  { id: 'self-kindness', title: 'مهربانی با خود', category: 'meditation', minutes: 4, summary: 'جمله‌هایی گرم برای روزهای سخت',
    about: 'همان لحنی را که برای یک دوست به کار می‌برید، به خودتان برگردانید.',
    body: { type: 'guided', audio: 'quiet-keys', steps: [
      { text: 'دستتان را روی قلب یا هرجا که آرامتان می‌کند بگذارید.', seconds: 25 },
      { text: 'به خودتان بگویید: «این لحظه، لحظه‌ی سختی است.»', seconds: 35 },
      { text: '«رنج بخشی از زندگی همه‌ی آدم‌هاست. من تنها نیستم.»', seconds: 40 },
      { text: '«بگذار با خودم مهربان باشم.»', seconds: 40 },
      { text: 'کسی را به یاد بیاورید که دوستتان دارد. نگاهش به شما چه شکلی است؟', seconds: 45 },
      { text: 'همان نگاه را چند نفس برای خودتان نگه دارید.', seconds: 40 },
      { text: 'یک جمله‌ی مهربان انتخاب کنید و تا آخر روز همراه داشته باشید.', seconds: 25 },
    ] } },

  { id: 'grounding', title: 'پنج حس', category: 'anxiety', minutes: 3, summary: 'بازگشت به لحظه با تمرین ۵-۴-۳-۲-۱',
    about: 'وقتی ذهن از لحظه دور می‌شود، حواس پنج‌گانه راه برگشت را نشان می‌دهند.',
    body: { type: 'guided', steps: [
      { text: 'پنج چیز را که می‌بینید نام ببرید. به رنگ و شکلشان دقت کنید.', seconds: 40 },
      { text: 'چهار چیز را که لمس می‌کنید حس کنید: پارچه‌ی لباس، صندلی، هوا.', seconds: 35 },
      { text: 'به سه صدا گوش بدهید؛ نزدیک‌ترین و دورترین صدا کدام است؟', seconds: 35 },
      { text: 'دو بو را پیدا کنید، یا دو بویی را که دوست دارید به یاد بیاورید.', seconds: 25 },
      { text: 'یک مزه را در دهانتان حس کنید.', seconds: 20 },
      { text: 'یک نفس آرام. شما اینجایید، در همین لحظه.', seconds: 20 },
    ] } },
  { id: 'thought-record', title: 'ثبت فکر', category: 'anxiety', minutes: 10, summary: 'فکر نگران‌کننده را از نزدیک ببینید',
    about: 'تمرینی برگرفته از رویکرد شناختی-رفتاری. هدف مثبت‌اندیشی نیست؛ دیدنِ تصویر کامل‌تر است.',
    body: { type: 'reflect', closing: 'فکرها واقعیت نیستند؛ رویدادهایی ذهنی‌اند که می‌شود دوباره به آن‌ها نگاه کرد.', prompts: [
      { type: 'text', q: 'چه اتفاقی افتاد؟', hint: 'فقط آنچه یک دوربین می‌توانست ضبط کند.' },
      { type: 'text', q: 'چه فکری از ذهنتان گذشت؟' },
      { type: 'scale', q: 'چقدر این فکر را باور دارید؟', low: 'خیلی کم', high: 'کاملاً' },
      { type: 'text', q: 'چه شواهدی این فکر را تأیید می‌کند؟' },
      { type: 'text', q: 'چه شواهدی با آن جور درنمی‌آید؟' },
      { type: 'text', q: 'نگاهی متعادل‌تر به این موقعیت چیست؟', hint: 'اگر دوستتان جای شما بود به او چه می‌گفتید؟' },
      { type: 'scale', q: 'حالا چقدر فکر اول را باور دارید؟', low: 'خیلی کم', high: 'کاملاً' },
    ] } },
  { id: 'control-circle', title: 'دایره‌ی اختیار', category: 'anxiety', minutes: 6, summary: 'جدا کردن آنچه در دست شماست',
    about: 'نگرانی‌ها را به دو دسته تقسیم می‌کنیم تا انرژی به جای درستش برسد.',
    body: { type: 'reflect', closing: 'همان یک قدم کافی است. بقیه را می‌توانید فعلاً بیرون دایره بگذارید.', prompts: [
      { type: 'text', q: 'این روزها نگران چه هستید؟' },
      { type: 'text', q: 'کدام بخش آن در اختیار شما نیست؟' },
      { type: 'text', q: 'کدام بخش در اختیار شماست؟' },
      { type: 'text', q: 'کوچک‌ترین قدمی که می‌توانید در ۲۴ ساعت آینده بردارید چیست؟' },
    ] } },
  { id: 'worry-box', title: 'صندوق نگرانی', category: 'anxiety', minutes: 5, summary: 'نگرانی را بنویسید و زمانی برایش بگذارید',
    about: 'به جای جنگیدن با نگرانی، برایش وقت مشخصی تعیین کنید.',
    body: { type: 'reflect', closing: 'نگرانی‌تان ثبت شد. تا زمان تعیین‌شده لازم نیست با خودتان حملش کنید.', prompts: [
      { type: 'text', q: 'چه چیزی ذهنتان را مشغول کرده است؟' },
      { type: 'scale', q: 'این نگرانی الان چقدر شدید است؟', low: 'کم', high: 'زیاد' },
      { type: 'choice', q: 'چه زمانی به آن فکر خواهید کرد؟', options: ['امروز عصر، ۱۵ دقیقه', 'فردا صبح، ۱۵ دقیقه', 'در جلسه‌ی بعدی درمان'] },
    ] } },

  { id: 'muscle-release', title: 'انقباض و رهایی', category: 'relaxation', minutes: 6, summary: 'رهاسازی تدریجی عضلات',
    about: 'هر گروه عضله را چند ثانیه منقبض و سپس رها می‌کنیم. در صورت درد یا آسیب‌دیدگی، از آن بخش بگذرید.',
    body: { type: 'guided', audio: 'caspian', steps: [
      { text: 'راحت بنشینید یا دراز بکشید و چند نفس آرام بکشید.', seconds: 30 },
      { text: 'دست‌ها را مشت کنید… نگه دارید… و رها کنید. تفاوت را حس کنید.', seconds: 40 },
      { text: 'بازوها را جمع کنید… نگه دارید… و رها کنید.', seconds: 40 },
      { text: 'شانه‌ها را تا نزدیک گوش بالا بیاورید… و بگذارید بیفتند.', seconds: 40 },
      { text: 'چشم‌ها و پیشانی را جمع کنید… و صورت را نرم کنید.', seconds: 40 },
      { text: 'شکم را سفت کنید… و با بازدم رها کنید.', seconds: 40 },
      { text: 'ران‌ها و ساق‌ها را منقبض کنید… و رها کنید.', seconds: 45 },
      { text: 'پنجه‌ی پاها را جمع کنید… و رها کنید.', seconds: 35 },
      { text: 'چند نفس در این سنگینیِ خوشایند بمانید.', seconds: 50 },
    ] } },
  { id: 'neck-release', title: 'رهایی گردن و شانه', category: 'relaxation', minutes: 3, summary: 'پشت میز هم می‌شود انجامش داد',
    about: 'حرکت‌ها را آهسته و بدون فشار انجام دهید.',
    body: { type: 'guided', steps: [
      { text: 'صاف بنشینید و شانه‌ها را سه بار به عقب بچرخانید.', seconds: 25 },
      { text: 'گوش راست را به سمت شانه‌ی راست ببرید و همان‌جا نفس بکشید.', seconds: 35 },
      { text: 'آرام به وسط برگردید و سمت چپ را انجام دهید.', seconds: 35 },
      { text: 'چانه را به سینه نزدیک کنید و پشت گردن را حس کنید.', seconds: 30 },
      { text: 'دست‌ها را پشت سر قلاب کنید و قفسه‌ی سینه را باز کنید.', seconds: 30 },
      { text: 'رها کنید. یک نفس عمیق و یک لبخند کوچک.', seconds: 20 },
    ] } },

  { id: 'name-emotion', title: 'نام احساس', category: 'emotion', minutes: 5, summary: 'احساس، جای آن در بدن و نیاز پشت آن',
    about: 'نام گذاشتن روی احساس، اولین قدم برای تنظیم آن است.',
    body: { type: 'reflect', closing: 'هر احساسی پیامی دارد. شما امروز یکی از آن‌ها را شنیدید.', prompts: [
      { type: 'choice', q: 'نزدیک‌ترین احساس الان کدام است؟', options: ['غم', 'اضطراب', 'خشم', 'شرم', 'دلتنگی', 'آرامش', 'شادی'] },
      { type: 'scale', q: 'شدت آن چقدر است؟', low: 'ملایم', high: 'شدید' },
      { type: 'text', q: 'آن را کجای بدنتان حس می‌کنید؟' },
      { type: 'text', q: 'این احساس از چه نیازی خبر می‌دهد؟', hint: 'مثلاً امنیت، استراحت، دیده شدن، ارتباط' },
      { type: 'text', q: 'امروز چطور می‌توانید کمی به این نیاز برسید؟' },
    ] } },
  { id: 'i-message', title: 'گفت‌وگوی بی‌سرزنش', category: 'emotion', minutes: 7, summary: 'خواسته‌تان را روشن و محترمانه بگویید',
    about: 'با ساختن یک «پیامِ من»، احساس و نیازتان را بدون سرزنش بیان می‌کنید.',
    body: { type: 'reflect', closing: 'جمله‌ها را کنار هم بگذارید و یک بار بلند بخوانید. لازم نیست بی‌نقص باشد.', prompts: [
      { type: 'text', q: 'چه موقعیتی پیش آمد؟', hint: '«وقتی که…»؛ بدون قضاوت و بدون «همیشه» و «هیچ‌وقت»' },
      { type: 'text', q: 'چه احساسی پیدا کردید؟', hint: '«احساس کردم…»' },
      { type: 'text', q: 'چه چیزی برایتان مهم بود؟', hint: '«چون برای من مهم است که…»' },
      { type: 'text', q: 'چه درخواست مشخصی دارید؟', hint: '«دوست دارم که…»' },
    ] } },
  { id: 'other-side', title: 'از نگاه دیگری', category: 'emotion', minutes: 6, summary: 'تمرین همدلی در یک اختلاف',
    about: 'فهمیدن نگاه دیگری به معنای پذیرفتن آن نیست.',
    body: { type: 'reflect', closing: 'دیدن هر دو سوی ماجرا، انتخاب‌های بیشتری پیش رویتان می‌گذارد.', prompts: [
      { type: 'text', q: 'اختلاف یا دلخوری چه بود؟' },
      { type: 'text', q: 'شما چه احساسی و چه نیازی داشتید؟' },
      { type: 'text', q: 'اگر جای طرف مقابل بودید، ماجرا را چطور تعریف می‌کردید؟' },
      { type: 'text', q: 'چه چیزی میان شما دو نفر مشترک است؟' },
    ] } },

  { id: 'gratitude', title: 'سه چیز خوب', category: 'reflection', minutes: 4, summary: 'سه لحظه‌ی خوب امروز',
    about: 'لازم نیست بزرگ باشند؛ یک چای گرم هم حساب است.',
    body: { type: 'reflect', closing: 'این سه لحظه حالا در دفترچه‌تان مانده‌اند.', prompts: [
      { type: 'text', q: 'اولین چیز خوب امروز چه بود؟' },
      { type: 'text', q: 'دومی؟' },
      { type: 'text', q: 'و سومی؟' },
      { type: 'text', q: 'خودتان در به وجود آمدن یکی از آن‌ها چه نقشی داشتید؟' },
    ] } },
  { id: 'small-step', title: 'یک قدم کوچک', category: 'reflection', minutes: 4, summary: 'برای روزهایی که شروع کردن سخت است',
    about: 'گاهی انگیزه بعد از شروع می‌آید، نه قبل از آن.',
    body: { type: 'reflect', closing: 'همین که انتخابش کردید یعنی شروع شده است.', prompts: [
      { type: 'choice', q: 'امروز کدام بخش زندگی به توجه نیاز دارد؟', options: ['بدن', 'خانه', 'رابطه‌ها', 'کار یا درس', 'لذت و تفریح'] },
      { type: 'text', q: 'کاری که در کمتر از ده دقیقه انجام می‌شود چیست؟' },
      { type: 'text', q: 'دقیقاً چه زمانی و کجا انجامش می‌دهید؟' },
      { type: 'scale', q: 'چقدر مطمئنید که انجامش می‌دهید؟', low: 'کم', high: 'زیاد' },
    ] } },
  { id: 'letter', title: 'نامه به خودم', category: 'reflection', minutes: 10, summary: 'چند خط برای خودتان در شش ماه دیگر',
    about: 'با صدایی گرم و صادق بنویسید.',
    body: { type: 'reflect', closing: 'نامه‌تان در دفترچه ماند. هر زمان خواستید دوباره بخوانیدش.', prompts: [
      { type: 'text', q: 'این روزها را چطور برای خودِ آینده‌تان توصیف می‌کنید؟' },
      { type: 'text', q: 'به چه چیزی در خودتان افتخار می‌کنید؟' },
      { type: 'text', q: 'برای خودِ آینده‌تان چه آرزویی دارید؟' },
    ] } },
];
