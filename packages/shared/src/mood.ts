export type MoodLevel = 1 | 2 | 3 | 4 | 5;

/** Mood is shown to patients as weather («هوای دل»); therapists see the plain label. */
export const MOODS: Record<MoodLevel, { weather: string; plain: string; line: string }> = {
  1: { weather: 'طوفانی', plain: 'خیلی بد', line: 'هوای دلتان طوفانی است. لازم نیست همین حالا چیزی را حل کنید؛ فقط چند نفس کنار هم.' },
  2: { weather: 'بارانی', plain: 'بد', line: 'امروز کمی سنگین است. قدم‌های کوچک هم حساب‌اند.' },
  3: { weather: 'ابری', plain: 'معمولی', line: 'هوا نه گرم است و نه سرد. فرصت خوبی برای یک مکث کوتاه.' },
  4: { weather: 'نیمه‌آفتابی', plain: 'خوب', line: 'نور راهش را پیدا کرده. ببینید چه چیزی امروز کمک کرده است.' },
  5: { weather: 'آفتابی', plain: 'خیلی خوب', line: 'چه هوای خوبی. این حس را جایی یادداشت کنید تا برای روزهای ابری بماند.' },
};
export const MOOD_LEVELS: MoodLevel[] = [1, 2, 3, 4, 5];

export const EMOTIONS = {
  calm: 'آرامش', hope: 'امید', joy: 'شادی', gratitude: 'قدردانی', pride: 'رضایت از خود', love: 'مهر',
  anxiety: 'اضطراب', sadness: 'غم', anger: 'خشم', tired: 'خستگی', lonely: 'تنهایی', guilt: 'احساس گناه',
  shame: 'شرم', confused: 'سردرگمی', bored: 'بی‌حوصلگی', longing: 'دلتنگی',
} as const;
export type EmotionId = keyof typeof EMOTIONS;
export const EMOTION_IDS = Object.keys(EMOTIONS) as EmotionId[];
export const PLEASANT: EmotionId[] = ['calm', 'hope', 'joy', 'gratitude', 'pride', 'love'];

export const SCALE_LABELS = ['خیلی کم', 'کم', 'متوسط', 'زیاد', 'خیلی زیاد'] as const;

export const FOCUS_AREAS = ['اضطراب', 'استرس شغلی', 'خواب', 'خلق پایین', 'روابط', 'سوگ', 'عزت‌نفس', 'تمرکز', 'مدیریت خشم', 'رشد فردی'] as const;
