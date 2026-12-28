import { z } from 'zod';

/** Referência a um card: URL do Trello, shortLink ou ID. */
export const cardReferenceSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .describe('URL do card (https://trello.com/c/...), shortLink de 8 caracteres ou ID de 24 caracteres');

export const limitSchema = (max, fallback) =>
  z.number().int().min(1).max(max).default(fallback).describe(`Quantidade máxima de resultados (1 a ${max})`);
