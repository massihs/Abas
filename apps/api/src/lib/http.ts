import type { FastifyRequest } from 'fastify';
import { z } from 'zod';

/** An error whose message is written for the person using the app. */
export class ApiError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
export const notFound = (what = 'مورد درخواستی') => new ApiError(404, 'not_found', `${what} پیدا نشد.`);
export const conflict = (message: string) => new ApiError(409, 'conflict', message);
export const invalid = (message: string) => new ApiError(400, 'invalid', message);

export const parse = <T extends z.ZodType>(schema: T, value: unknown): z.infer<T> => schema.parse(value);
export const idParam = (req: FastifyRequest, name = 'id'): string => {
  const parsed = z.uuid().safeParse((req.params as Record<string, string>)[name]);
  if (!parsed.success) throw notFound();
  return parsed.data;
};

export const text = (max: number, min = 1) => z.string().trim().min(min).max(max);
export const zDay = z.iso.date();
export const zLevel = z.number().int().min(1).max(5);
export const zMinute = z.number().int().min(0).max(1439);
