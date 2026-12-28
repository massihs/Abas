export type PodcastTopic = 'anxiety' | 'sleep' | 'relationships' | 'growth' | 'mind';
export const PODCAST_TOPICS: Record<PodcastTopic, string> = {
  anxiety: 'اضطراب و استرس', sleep: 'خواب', relationships: 'رابطه‌ها', growth: 'رشد فردی', mind: 'شناخت ذهن',
};
export interface Podcast {
  id: string; title: string; summary: string; topic: PodcastTopic; transcript: string; /** Start second and text of each sentence, when the recording has them. */ cues: [number, string][] | null; hasAudio: boolean; seconds: number; published: boolean;
  therapistName: string; mine: boolean; createdAt: string; position: number; done: boolean;
}
