// Ported from the Underwriting.dc.html mockup (Claude Design canvas). Mock data only —
// this is the UI prototype phase. Real extraction/typed domain engine is tracked in TODO.md.

export type YesNo = 'yes' | 'no';

export interface Facts {
	preis: number;
	flaeche: number | null;
	zimmer: number | null;
	stock: number | null;
	baujahr: number | null;
	ort: string | null;
	lift: YesNo | null;
	keller: YesNo | null;
	balkon: YesNo | null;
	parkplatz: YesNo | null;
	moebliert: YesNo | null;
	heizung: string | null;
	hwb: number | null;
	fgee: number | null;
	bk: number | null;
	ruecklage: number | null;
	ruecklageInBk: boolean;
	makler: number;
	vertrag: number;
	verkaeufer: 'private' | 'agency' | null;
	doppelmakler: YesNo | null;
	nahe: YesNo | null;
	tenancy: boolean;
	mieteNetto: number | null;
	leaseEnd: string | null;
	mieteMoebliert: YesNo | null;
}

export interface Assumptions {
	miete: number;
	ltv: number;
	zins: number;
	laufzeit: number;
	leerstand: number;
	instand: number;
	verwaltung: number;
	steuer: number;
	wertsteig: number;
	halten: number;
	resident: boolean;
}

export interface Market {
	lo: number;
	hi: number;
}

export interface Provider {
	name: string;
	timing: string;
	fallback: boolean;
}

export interface Claim {
	q: string;
	why: string;
}

export interface Case {
	label: string;
	f: Facts;
	a: Assumptions;
	market: Market;
	provider: Provider;
	claims: Claim[];
}

export interface NkLine {
	k: string;
	n: string;
	v: number;
}

export interface CalcResult {
	price: number;
	rent: number;
	area: number;
	hasArea: boolean;
	loan: number;
	nk: NkLine[];
	nkTotal: number;
	nkPct: number;
	equity: number;
	ruecklage: number;
	ruecklageDerived: boolean;
	vac: number;
	mgmt: number;
	noi: number;
	pay: number;
	interest: number;
	principal: number;
	cf: number;
	tax: number;
	cfTax: number;
	depr: number;
	bePrice: number;
	beRent: number;
	grossYield: number;
	netYield: number;
}

export interface HoldResult {
	cum: number;
	princ: number;
	value: number;
	sell: number;
	bal: number;
	netOut: number;
	total: number;
	recover: number | null;
}

export type Severity = 'blocker' | 'warning' | 'note' | 'positive';

export interface Flag {
	sev: Severity;
	title: string;
	why: string;
	docs: string[];
}

/* ---------- mock cases ---------- */

export function caseClean(): Case {
	return {
		label: '1120 Wien / Meidling',
		f: {
			preis: 269000, flaeche: 54, zimmer: 2, stock: 3, baujahr: 1978, ort: '1120 Wien / Meidling',
			lift: 'yes', keller: 'yes', balkon: 'yes', parkplatz: 'no', moebliert: 'no',
			heizung: 'Fernwärme', hwb: 78.4, fgee: 1.12,
			bk: 132, ruecklage: 41, ruecklageInBk: false,
			makler: 3.0, vertrag: 1.5, verkaeufer: 'agency', doppelmakler: 'no', nahe: 'no',
			tenancy: false, mieteNetto: null, leaseEnd: null, mieteMoebliert: 'no'
		},
		a: {
			miete: 795, ltv: 65, zins: 3.9, laufzeit: 25, leerstand: 4, instand: 45,
			verwaltung: 0, steuer: 42, wertsteig: 1.8, halten: 12, resident: true
		},
		market: { lo: 13.8, hi: 16.4 },
		provider: { name: 'claude-sonnet-4.5', timing: 'answered in 3.1 s, 14 of 21 fields', fallback: false },
		claims: [
			{ q: '„Mietzins frei vereinbar, kein Richtwertmietzins anwendbar."', why: 'Baujahr 1978 is consistent with this, but the listing does not say whether the building was built with Wohnbauförderung, which would reinstate a cap.' },
			{ q: '„Instandhaltungsrücklage laut Verwaltung ausreichend dotiert."', why: 'No figure quoted. Ask for the Rücklagenstand as at the last Wirtschaftsplan.' },
			{ q: '„Fenster 2019 komplett getauscht."', why: 'Not visible in the Energieausweis dated 2016. Either the HWB is stale or the claim is.' }
		]
	};
}

export function caseFlagged(): Case {
	return {
		label: '1100 Wien / Favoriten',
		f: {
			preis: 198500, flaeche: 41, zimmer: 2, stock: 0, baujahr: null, ort: '1100 Wien / Favoriten',
			lift: null, keller: null, balkon: 'no', parkplatz: 'no', moebliert: 'no',
			heizung: 'Gas', hwb: null, fgee: null,
			bk: 168, ruecklage: null, ruecklageInBk: true,
			makler: 3.6, vertrag: 1.5, verkaeufer: 'private', doppelmakler: 'yes', nahe: null,
			tenancy: true, mieteNetto: 430, leaseEnd: null, mieteMoebliert: 'no'
		},
		a: {
			miete: 560, ltv: 70, zins: 4.3, laufzeit: 25, leerstand: 6, instand: 55,
			verwaltung: 3.5, steuer: 42, wertsteig: 1.2, halten: 12, resident: true
		},
		market: { lo: 14.2, hi: 17.1 },
		provider: { name: 'local regex parser', timing: 'primary provider timed out after 20 s', fallback: true },
		claims: [
			{ q: '„Wohnung ist unbefristet vermietet, Mietzins jederzeit anhebbar."', why: 'Contradictory. An unbefristeter Altmietvertrag is where rent cannot be moved. Read the Mietvertrag before believing either half.' },
			{ q: '„Erstbezug nach Generalsanierung 2021."', why: 'A generalsanierte Wohnung with a sitting tenant at 10.5 €/m² is unlikely. No Baubescheid or invoices referenced.' },
			{ q: '„Keine Rücklage nötig, Haus wurde 2020 saniert."', why: 'Not a thing. The Rücklage exists by law; a low balance is a liability that transfers to you.' },
			{ q: '„Betriebskosten inkl. Rücklage ca. € 168."', why: 'If the Rücklage is folded in, the split is unknown and the Wirtschaftsplan is the only source.' }
		]
	};
}

export function listingText(k: 'clean' | 'flagged'): string {
	if (k === 'flagged') {
		return 'ANLEGERWOHNUNG 1100 WIEN — 2 Zimmer, ca. 41 m², Erdgeschoss\n\nKaufpreis € 198.500,-\n\nErstbezug nach Generalsanierung 2021. Ruhige Lage, Nähe Reumannplatz, U1 in 6 Minuten.\nDie Wohnung ist unbefristet vermietet, Mietzins jederzeit anhebbar. Aktuelle Nettomiete € 430,-.\nBetriebskosten inkl. Rücklage ca. € 168,- monatlich. Gasetagenheizung.\nKeine Rücklage nötig, Haus wurde 2020 saniert.\n\nProvision: 3,6 % des Kaufpreises zzgl. 20 % USt. Doppelmaklertätigkeit möglich.\nVerkauf durch Privatperson.\n\nEnergieausweis: in Ausarbeitung.\nBaujahr: auf Anfrage.';
	}
	return 'EIGENTUMSWOHNUNG 1120 WIEN MEIDLING — 2 Zimmer, 54 m², 3. Liftstock\n\nKaufpreis € 269.000,-\n\nBaujahr 1978, Fernwärme, Lift, Kellerabteil, Süd-Balkon 6 m².\nBetriebskosten € 132,- monatlich, Instandhaltungsrücklage € 41,- monatlich (gesondert ausgewiesen).\nHWB 78,4 kWh/m²a, fGEE 1,12 (Energieausweis 2016).\nFenster 2019 komplett getauscht.\nMietzins frei vereinbar, kein Richtwertmietzins anwendbar.\nInstandhaltungsrücklage laut Verwaltung ausreichend dotiert.\n\nDerzeit leerstehend, Übergabe nach Vereinbarung.\nProvision: 3 % des Kaufpreises zzgl. 20 % USt. Verkauf über Maklerbüro.';
}

/* ---------- formatting ---------- */

export function grp(n: number): string {
	return String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}
export function eur(n: number): string {
	return (n < -0.5 ? '−' : '') + '€ ' + grp(n);
}
export function eurS(n: number): string {
	const s = n < 0 ? '−' : n > 0 ? '+' : '';
	return s + '€ ' + grp(n);
}
export function plural(n: number, w: string): string {
	return n + ' ' + w + (n === 1 ? '' : 's');
}
export function pc(n: number, d = 1): string {
	return (Math.round(n * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace('-', '−') + '%';
}

/* ---------- maths ----------
 * ponytail: this mirrors the mockup's inline math 1:1 (flat rates, no bisection) rather
 * than the tested domain engine from plan.md — swap for src/lib/domain/* per TODO.md.
 */

export function payment(loan: number, a: Assumptions): number {
	const r = a.zins / 100 / 12;
	const n = a.laufzeit * 12;
	return r > 0 ? (loan * r) / (1 - Math.pow(1 + r, -n)) : loan / n;
}

export function calc(f: Facts, a: Assumptions, priceOv?: number, rentOv?: number): CalcResult {
	const price = priceOv === undefined ? f.preis : priceOv;
	const rent = rentOv === undefined ? a.miete : rentOv;
	const hasArea = f.flaeche !== null && f.flaeche !== undefined && f.flaeche > 0;
	const area = hasArea ? (f.flaeche as number) : 0;
	const loan = (price * a.ltv) / 100;
	const nk: NkLine[] = [
		{ k: 'Grunderwerbsteuer', n: '3.5%', v: price * 0.035 },
		{ k: 'Grundbucheintragung', n: '1.1%', v: price * 0.011 },
		{ k: 'Vertragserrichtung', n: pc(f.vertrag) + ' + USt', v: (price * f.vertrag) / 100 * 1.2 },
		{ k: 'Maklerprovision', n: pc(f.makler) + ' + USt', v: (price * f.makler) / 100 * 1.2 },
		{ k: 'Pfandrechtseintragung', n: '1.2% of loan', v: loan * 0.012 },
		{ k: 'Bearbeitungsgebühr Bank', n: '1.0% of loan', v: loan * 0.01 }
	];
	const nkTotal = nk.reduce((s, x) => s + x.v, 0);
	const equity = price + nkTotal - loan;
	const ruecklageDerived = f.ruecklageInBk || f.ruecklage === null;
	const ruecklage = f.ruecklageInBk || f.ruecklage === null ? 0.9 * area : (f.ruecklage as number);
	const vac = (rent * a.leerstand) / 100;
	const mgmt = (rent * a.verwaltung) / 100;
	const noi = rent - vac - ruecklage - a.instand - mgmt;
	const pay = payment(loan, a);
	const r = a.zins / 100 / 12;
	const interest = loan * r;
	const principal = pay - interest;
	const cf = noi - pay;
	const depr = (price * 0.8 * 0.015) / 12;
	const taxable = noi - interest - depr;
	const tax = a.resident ? (taxable * a.steuer) / 100 : (Math.max(0, taxable) * a.steuer) / 100;
	const factor = r > 0 ? r / (1 - Math.pow(1 + r, -a.laufzeit * 12)) : 1 / (a.laufzeit * 12);
	const bePrice = noi / ((a.ltv / 100) * factor);
	const beRent = (ruecklage + a.instand + pay) / (1 - a.leerstand / 100 - a.verwaltung / 100);
	return {
		price, rent, area, hasArea, loan, nk, nkTotal, nkPct: (nkTotal / price) * 100,
		equity, ruecklage, ruecklageDerived, vac, mgmt, noi,
		pay, interest, principal, cf, tax, cfTax: cf - tax, depr,
		bePrice, beRent,
		grossYield: (rent * 12 / price) * 100, netYield: (noi * 12 / (price + nkTotal)) * 100
	};
}

export function hold(f: Facts, a: Assumptions, c: CalcResult): HoldResult {
	const r = a.zins / 100 / 12;
	const months = a.halten * 12;
	let bal = c.loan;
	let cum = 0;
	let princ = 0;
	let recover: number | null = null;
	for (let m = 1; m <= months; m++) {
		const i = bal * r;
		const p = c.pay - i;
		bal -= p;
		princ += p;
		cum += c.cf;
		if (m % 12 === 0) {
			const y = m / 12;
			const gain = c.price * (Math.pow(1 + a.wertsteig / 100, y) - 1);
			if (recover === null && gain + princ >= c.nkTotal) recover = y;
		}
	}
	const value = c.price * Math.pow(1 + a.wertsteig / 100, a.halten);
	const sell = value * 0.036;
	const netOut = value - sell - bal;
	const total = ((netOut - c.equity + cum) / c.equity) * 100;
	return { cum, princ, value, sell, bal, netOut, total, recover };
}

export function rules(f: Facts, a: Assumptions, c: CalcResult): Flag[] {
	const out: Flag[] = [];
	const B: Severity = 'blocker', W: Severity = 'warning', N: Severity = 'note', P: Severity = 'positive';
	if (!c.hasArea) out.push({ sev: B, title: 'Wohnfläche not stated',
		why: 'Area is the denominator of every per-m² figure and the basis of the modelled Rücklage. Without it the €/m² rate, the market-rent band and the Rücklage all drop out, and no yield here is comparable to anything.',
		docs: ['Nutzwertgutachten', 'Grundriss with Flächenberechnung', 'Kaufvertrag'] });
	if (f.baujahr === null) out.push({ sev: B, title: 'Baujahr not stated',
		why: 'Baujahr decides whether the Mietrechtsgesetz Richtwert applies and whether Altbau Erhaltungspflicht sits with the owner. Every rent figure below is provisional until it is known.',
		docs: ['Bauakt (MA 37)', 'Energieausweis', 'Grundbuchauszug'] });
	if (f.ruecklageInBk || f.ruecklage === null) out.push({ sev: B, title: 'Instandhaltungsrücklage not separately stated',
		why: f.ruecklageInBk ? 'The listing folds the Rücklage into the Betriebskosten figure, so the split is unknown. Rücklage is modelled at 0.90 €/m² and is not a measured value.' : 'No Rücklage figure at all. Modelled at 0.90 €/m².',
		docs: ['Rücklagenstand', 'Wirtschaftsplan', 'Eigentümerversammlungs-Protokolle (3 Jahre)'] });
	if (f.tenancy && f.mieteNetto !== null && f.mieteNetto < a.miete * 0.85) out.push({ sev: B, title: 'Sitting tenant well below the assumed Nettomiete',
		why: 'Current Nettomiete is ' + eur(f.mieteNetto) + ' against ' + eur(a.miete) + ' assumed — ' + pc((1 - f.mieteNetto / a.miete) * 100, 0) + ' below. If the lease is unbefristet the assumed rent is unreachable for years, and the whole cash flow above is fiction.',
		docs: ['Mietvertrag', 'Mietzinsvorschreibung', 'Hauptmietzinsabrechnung'] });
	if (f.stock === 0) out.push({ sev: W, title: 'Erdgeschoss',
		why: 'Erdgeschoss lets slower and rents 5–10% under comparable upper floors in Vienna; also the higher burglary and noise exposure that tenants price in.', docs: ['Lageplan', 'Grundriss'] });
	if (f.lift === null) out.push({ sev: W, title: 'Lift not stated',
		why: 'Absence is not stated either way. In a walk-up above the second floor this moves both the achievable rent and the tenant pool.', docs: ['Hausverwaltung enquiry'] });
	if (f.hwb === null) out.push({ sev: W, title: 'No Energieausweis',
		why: 'Selling without a valid Energieausweis is a breach of the EAVG; more usefully, an unknown HWB hides the thermal retrofit that a Gas building faces before 2040.', docs: ['Energieausweis', 'Sanierungskonzept'] });
	else if (f.hwb > 200) out.push({ sev: W, title: 'HWB ' + f.hwb + ' kWh/m²a',
		why: 'Above 200 the building is a retrofit candidate; the Sonderumlage lands on you, not the tenant.', docs: ['Energieausweis', 'Wirtschaftsplan'] });
	if (f.heizung === 'Gas') out.push({ sev: W, title: 'Gasetagenheizung',
		why: 'Vienna intends to be gas-free by 2040. A per-flat gas boiler means a future Umstellung at owner cost and a weaker position with tenants now.', docs: ['Wirtschaftsplan', 'Fernwärme-Anschlussauskunft'] });
	if (f.doppelmakler === 'yes') out.push({ sev: N, title: 'Doppelmakler disclosed',
		why: 'The agent is paid by both sides. Nothing unlawful, but no part of the agent’s advice is on your side of the table.', docs: ['Maklervertrag'] });
	if (f.nahe === null && f.verkaeufer === 'private') out.push({ sev: N, title: 'Wirtschaftliches Naheverhältnis not disclosed',
		why: 'A private seller with an agent and no disclosure. Worth one question before the Anbot.', docs: [] });
	if (c.nkPct > 12) out.push({ sev: N, title: 'Nebenkosten at ' + pc(c.nkPct) + ' of the purchase price',
		why: 'Above the 10–13% band’s midpoint, driven by the ' + pc(f.makler) + ' Provision. It is recovered only by appreciation.', docs: [] });
	if (f.bk !== null && c.hasArea && f.bk / (f.flaeche as number) < 4.4) out.push({ sev: P, title: 'Betriebskosten at ' + (f.bk / (f.flaeche as number)).toFixed(2) + ' €/m²',
		why: 'At or below the Vienna band for this building age, so the recoverable side of the Vorschreibung is not carrying a hidden Sonderumlage.', docs: [] });
	if (f.zimmer === 2 && c.hasArea && (f.flaeche as number) <= 48) out.push({ sev: P, title: '2 Zimmer on ' + f.flaeche + ' m²',
		why: 'The most liquid rental format in this district — shortest expected vacancy of any layout here.', docs: [] });
	if (f.heizung === 'Fernwärme') out.push({ sev: P, title: 'Fernwärme',
		why: 'No boiler liability, no 2040 conversion, and the Betriebskosten line is stable.', docs: [] });
	if (f.lift === 'yes' && (f.stock as number) >= 3) out.push({ sev: P, title: 'Lift, third floor',
		why: 'Rentable to older tenants, which lengthens tenancies.', docs: [] });
	if (f.baujahr !== null && f.baujahr >= 1945) out.push({ sev: P, title: 'Baujahr ' + f.baujahr + ' — outside the Richtwert regime',
		why: 'Freier Mietzins applies, so the assumed Nettomiete is legally reachable.', docs: [] });
	if (f.keller === 'yes' && f.balkon === 'yes') out.push({ sev: P, title: 'Keller and Balkon',
		why: 'Both present. Roughly 4–6% on achievable rent in this district, and they shorten vacancy.', docs: [] });
	const order: Record<Severity, number> = { blocker: 0, warning: 1, note: 2, positive: 3 };
	return out.sort((x, y) => order[x.sev] - order[y.sev]);
}

export function beAtRent(f: Facts, a: Assumptions, rent: number): number {
	return calc(f, a, undefined, rent).bePrice;
}

export function niceStep(x: number): number {
	const p = Math.pow(10, Math.floor(Math.log10(Math.abs(x) || 1)));
	const n = x / p;
	return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

/* ---------- chart geometry ---------- */

export interface ChartTick {
	pos: number;
	label: string;
	/** Only set on xTicks — the data-table a11y fallback's second column. */
	cfLabel?: string;
}

export interface ChartResult {
	plotX: number; plotR: number; plotY: number; plotW: number; plotH: number; axisY: number;
	zeroY: number; belowH: number;
	path: string;
	yTicks: ChartTick[];
	xTicks: ChartTick[];
	hasCross: boolean; crossX: number; crossLabel: string; crossFlip: boolean;
	markX: number; markY: number; markLabel: string; markFlip: boolean;
	hasBand: boolean; bandX: number; bandW: number; bandLabel: string;
}

export function chart(f: Facts, a: Assumptions, c: CalcResult, sweep: 'rent' | 'price', market: Market, showMarketBand: boolean): ChartResult {
	const W = 760, H = 316, L = 62, R = 14, T = 12, B = 34;
	const plotX = L, plotR = W - R, plotY = T, axisY = H - B, plotW = plotR - L, plotH = axisY - T;
	const isRent = sweep === 'rent';
	const base = isRent ? a.miete : f.preis;
	const cross0 = isRent ? c.beRent : c.bePrice;
	let xMin = isRent ? Math.max(0, base * 0.55) : base * 0.62;
	let xMax = isRent ? base * 1.5 : base * 1.32;
	if (cross0 > 0 && isFinite(cross0)) {
		const m = (xMax - xMin) * 0.12;
		if (cross0 < xMin + m) xMin = Math.max(0, cross0 - m);
		if (cross0 > xMax - m) xMax = cross0 + m;
	}
	const N = 60;
	const pts: [number, number][] = [];
	for (let i = 0; i <= N; i++) {
		const x = xMin + ((xMax - xMin) * i) / N;
		const cc = isRent ? calc(f, a, undefined, x) : calc(f, a, x, undefined);
		pts.push([x, cc.cf]);
	}
	let yLo = Math.min(0, ...pts.map((p) => p[1]));
	let yHi = Math.max(0, ...pts.map((p) => p[1]));
	const padY = Math.max(60, (yHi - yLo) * 0.12);
	yLo -= padY;
	yHi += padY;
	const mx = (x: number) => plotX + ((x - xMin) / (xMax - xMin)) * plotW;
	const my = (y: number) => axisY - ((y - yLo) / (yHi - yLo)) * plotH;
	const path = pts.map((p, i) => (i ? 'L' : 'M') + mx(p[0]).toFixed(1) + ' ' + my(p[1]).toFixed(1)).join(' ');
	const zeroY = my(0);
	const cross = isRent ? c.beRent : c.bePrice;
	const hasCross = cross >= xMin && cross <= xMax;
	const crossX = mx(cross);
	const step = niceStep((yHi - yLo) / 5);
	const yTicks: ChartTick[] = [];
	for (let v = Math.ceil(yLo / step) * step; v <= yHi; v += step) {
		if (Math.abs(v) < step * 0.01) continue;
		yTicks.push({ pos: my(v), label: eurS(v) });
	}
	const xTicks: ChartTick[] = [];
	for (let i = 0; i <= 4; i++) {
		const x = xMin + ((xMax - xMin) * i) / 4;
		const cc = isRent ? calc(f, a, undefined, x) : calc(f, a, x, undefined);
		xTicks.push({ pos: mx(x), label: eur(x), cfLabel: eurS(cc.cf) });
	}
	const bandLo = isRent ? market.lo * c.area : beAtRent(f, a, market.lo * c.area);
	const bandHi = isRent ? market.hi * c.area : beAtRent(f, a, market.hi * c.area);
	const bLo = Math.max(plotX, mx(Math.min(bandLo, bandHi)));
	const bHi = Math.min(plotR, mx(Math.max(bandLo, bandHi)));
	const markX = mx(base), markY = my(c.cf);
	return {
		plotX, plotR, plotY, plotW, plotH, axisY,
		zeroY, belowH: Math.max(0, axisY - zeroY),
		path, yTicks, xTicks,
		hasCross, crossX,
		crossLabel: (isRent ? 'break-even rent ' : 'break-even ') + eur(cross),
		crossFlip: crossX > plotR - 130,
		markX, markY, markLabel: eurS(c.cf) + ' / month', markFlip: markX > plotR - 130,
		hasBand: showMarketBand && c.hasArea && bHi > bLo + 2, bandX: bLo, bandW: bHi - bLo,
		bandLabel: isRent ? 'market rent ' + market.lo.toFixed(1) + '–' + market.hi.toFixed(1) + ' €/m²' : 'break-even at market rent'
	};
}
