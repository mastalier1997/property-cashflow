// Phase 0 contract: the same Facts/Assumptions shape used by the domain engine (Phase 1),
// LLM extraction output (Phase 3), and persisted listings (Phase 2). One definition, not three.
import { z } from 'zod';

const yesNo = z.enum(['yes', 'no']);
export type YesNo = z.infer<typeof yesNo>;

export const FactsSchema = z.object({
	preis: z.number(),
	flaeche: z.number().nullable(),
	zimmer: z.number().nullable(),
	stock: z.number().nullable(),
	baujahr: z.number().nullable(),
	ort: z.string().nullable(),
	lift: yesNo.nullable(),
	keller: yesNo.nullable(),
	balkon: yesNo.nullable(),
	parkplatz: yesNo.nullable(),
	moebliert: yesNo.nullable(),
	heizung: z.string().nullable(),
	hwb: z.number().nullable(),
	fgee: z.number().nullable(),
	bk: z.number().nullable(),
	ruecklage: z.number().nullable(),
	ruecklageInBk: z.boolean(),
	makler: z.number(),
	vertrag: z.number(),
	verkaeufer: z.enum(['private', 'agency']).nullable(),
	doppelmakler: yesNo.nullable(),
	nahe: yesNo.nullable(),
	tenancy: z.boolean(),
	mieteNetto: z.number().nullable(),
	leaseEnd: z.string().nullable(),
	mieteMoebliert: yesNo.nullable()
});
export type Facts = z.infer<typeof FactsSchema>;

export const AssumptionsSchema = z.object({
	miete: z.number(),
	ltv: z.number(),
	zins: z.number(),
	laufzeit: z.number(),
	leerstand: z.number(),
	instand: z.number(),
	verwaltung: z.number(),
	steuer: z.number(),
	wertsteig: z.number(),
	halten: z.number(),
	resident: z.boolean()
});
export type Assumptions = z.infer<typeof AssumptionsSchema>;
