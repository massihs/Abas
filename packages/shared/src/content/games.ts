export type GameSkill = 'psych' | 'memory' | 'focus' | 'logic' | 'calm';
export const GAME_SKILLS: Record<GameSkill, string> = {
  psych: 'روان‌شناسی', memory: 'حافظه', focus: 'تمرکز', logic: 'منطق و حل مسئله', calm: 'رهایی از تنش',
};
export interface Game { id: string; title: string; skill: GameSkill; minutes: number; summary: string; how: string; scored: boolean }

export const GAMES: Game[] = [
  { id: 'thought-traps', title: 'تله‌های فکر', skill: 'psych', minutes: 4, scored: true,
    summary: 'خطای پنهان در هر فکر را پیدا کنید.', how: 'فکری آشنا می‌خوانید. ببینید ذهن در کدام تله افتاده است: ذهن‌خوانی، فاجعه‌سازی یا چیزی دیگر.' },
  { id: 'faces', title: 'زبان چهره', skill: 'psych', minutes: 3, scored: true,
    summary: 'احساس پشت هر چهره را بخوانید.', how: 'به ابروها، چشم‌ها و دهان دقت کنید و نزدیک‌ترین احساس را انتخاب کنید.' },
  { id: 'smile', title: 'لبخند پنهان', skill: 'psych', minutes: 2, scored: true,
    summary: 'چهره‌ی مهربان را میان چهره‌های اخم‌آلود پیدا کنید.', how: 'در هر جمع فقط یک چهره لبخند می‌زند. هرچه زودتر پیدایش کنید. تمرینی برای دیدن نشانه‌های دوستانه.' },
  { id: 'pause', title: 'مکث', skill: 'psych', minutes: 2, scored: true,
    summary: 'واکنش سریع، همراه با خویشتن‌داری.', how: 'با دیدن برگ سبز فوری لمس کنید و با دیدن آتش دست نگه دارید. تمرین فاصله گذاشتن میان محرک و پاسخ.' },
  { id: 'assertive', title: 'نه منفعل، نه پرخاشگر', skill: 'psych', minutes: 4, scored: true,
    summary: 'پاسخ قاطعانه و محترمانه را انتخاب کنید.', how: 'در هر موقعیت، پاسخی را پیدا کنید که هم حق شما را حفظ می‌کند و هم احترام طرف مقابل را.' },
  { id: 'memory', title: 'جفت‌های باغ', skill: 'memory', minutes: 3, scored: true,
    summary: 'نقش‌های همسان را پیدا کنید.', how: 'هر بار دو کاشی را برگردانید. جای نقش‌ها را به خاطر بسپارید و همه‌ی جفت‌ها را پیدا کنید.' },
  { id: 'sequence', title: 'رد نور', skill: 'memory', minutes: 3, scored: true,
    summary: 'ترتیب روشن شدن چراغ‌ها را تکرار کنید.', how: 'چراغ‌ها به ترتیب روشن می‌شوند. همان ترتیب را تکرار کنید؛ هر دور یک چراغ اضافه می‌شود.' },
  { id: 'schulte', title: 'جدول تمرکز', skill: 'focus', minutes: 2, scored: true,
    summary: 'عددهای ۱ تا ۲۵ را به ترتیب پیدا کنید.', how: 'نگاهتان را وسط جدول نگه دارید و عددها را از ۱ تا ۲۵ به ترتیب لمس کنید.' },
  { id: 'stroop', title: 'رنگ یا واژه؟', skill: 'focus', minutes: 2, scored: true,
    summary: 'به رنگ نگاه کنید، نه به معنای واژه.', how: 'نام یک رنگ با رنگی دیگر نوشته می‌شود. رنگی را انتخاب کنید که می‌بینید، نه واژه‌ای که می‌خوانید.' },
  { id: 'patterns', title: 'عدد گمشده', skill: 'logic', minutes: 4, scored: true,
    summary: 'قاعده‌ی دنباله را کشف کنید.', how: 'هر دنباله قاعده‌ای پنهان دارد. قاعده را پیدا و عدد بعدی را انتخاب کنید.' },
  { id: 'lanterns', title: 'فانوس‌ها', skill: 'logic', minutes: 4, scored: true,
    summary: 'همه‌ی فانوس‌ها را خاموش کنید.', how: 'با لمس هر فانوس، خودش و همسایه‌هایش تغییر می‌کنند. کاری کنید همه خاموش شوند.' },
  { id: 'sand', title: 'باغ شنی', skill: 'calm', minutes: 5, scored: false,
    summary: 'روی شن نقش بکشید و رها کنید.', how: 'با انگشت یا موس روی شن خط بکشید. هدف و امتیازی در کار نیست.' },
];
