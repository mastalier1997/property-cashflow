<script lang="ts">
	import {
		allCases, listingText, KASE_ORDER, calc, hold, rules, chart,
		eur, eurS, pc, plural, niceStep,
		type Case, type Facts, type Assumptions, type Severity, type Kase
	} from '$lib/underwriting';

	type Screen = 'list' | 'input' | 'result';
	type Phase = 'paste' | 'extracting' | 'extracted';
	type SortKey = 'label' | 'price' | 'sqm' | 'rent' | 'cf' | 'gap' | 'flags';

	// ponytail: structuredClone snapshot for the "vs listed" slider tick/delta — not reactive on purpose.
	const initial = allCases();
	const orig = structuredClone(initial);

	let data = $state<Record<Kase, Case>>(structuredClone(initial));
	let kase = $state<Kase>('meidling');
	let screen = $state<Screen>('list');
	// Ottakring starts unanalysed (pasted but not yet run) — matches the design's default state.
	let phases = $state<Record<Kase, Phase>>({ meidling: 'extracted', favoriten: 'extracted', margareten: 'extracted', donaustadt: 'extracted', ottakring: 'paste' });
	let sweep = $state<'rent' | 'price'>('price');
	let pastes = $state<Record<Kase, string>>(Object.fromEntries(KASE_ORDER.map((id) => [id, listingText(id)])) as Record<Kase, string>);
	let checked = $state<Record<string, boolean>>({});
	let showMarketBand = $state(true);
	let sortKey = $state<SortKey>('cf');
	let sortDir = $state<1 | -1>(-1);

	const phase = $derived(phases[kase]);
	const cur = $derived(data[kase]);
	const origCur = $derived(orig[kase]);
	const c = $derived(calc(cur.f, cur.a));
	const h = $derived(hold(cur.f, cur.a, c));
	const flags = $derived(rules(cur.f, cur.a, c));
	const blockers = $derived(flags.filter((x) => x.sev === 'blocker'));
	const ch = $derived(chart(cur.f, cur.a, c, sweep, cur.market, showMarketBand));
	const stackTotal = $derived(c.price + c.nkTotal);
	const gap = $derived(c.bePrice - cur.f.preis);

	const sevColor: Record<Severity, string> = { blocker: '#d2cefd', warning: '#cfd3e5', note: '#9397ab', positive: '#9397ab' };

	function openListing(id: Kase) {
		kase = id;
		// 'input' also covers 'extracting' — reopening mid-run should show the progress
		// screen again, not jump straight to a Result that isn't ready yet.
		screen = phases[id] === 'extracted' ? 'result' : 'input';
	}

	function analyse() {
		const id = kase;
		phases[id] = 'extracting';
		setTimeout(() => (phases[id] = 'extracted'), 1400);
	}

	// ponytail: `any`-cast field access — setF/setA plus the fieldValue/sliderValue/sliderOrig
	// readers below. A typed per-field union isn't worth it for a mockup;
	// Phase 3's Zod schema (plan.md §3.4) replaces this whole edit surface.
	function setF(key: keyof Facts, v: unknown) {
		(cur.f as any)[key] = v;
	}
	function setA(key: keyof Assumptions, v: unknown) {
		(cur.a as any)[key] = v;
	}
	function parseNum(t: string): number | null {
		const v = String(t).replace(/[ .\s]/g, '').replace(',', '.');
		if (v === '') return null;
		const n = parseFloat(v);
		return isNaN(n) ? null : n;
	}

	function inputStyle(missing: boolean, w: number) {
		return `width:${w}px; padding:2px 5px; font-size:12.5px; font-variant-numeric:tabular-nums lining-nums; color:${missing ? '#b5abfc' : '#f3f5fe'}; background:${missing ? 'repeating-linear-gradient(135deg,#292b31 0 5px,#2b2741 5px 10px)' : '#232532'}; border:0; border-bottom:1px ${missing ? 'dashed #7969b8' : 'solid #9397ab'}; border-radius:2px 2px 0 0;`;
	}

	interface FieldDef {
		label: string;
		kind: 'num' | 'text' | 'pick' | 'switch';
		key: string;
		scope: 'f' | 'a';
		unit?: string;
		width?: number;
		options?: [string, string][];
		onLabel?: string;
		offLabel?: string;
		derivedNote?: string;
	}

	function buildFactGroups(): { title: string; note: string; fields: FieldDef[] }[] {
		const groups: { title: string; note: string; fields: FieldDef[] }[] = [
			{ title: 'Object', note: '', fields: [
				{ label: 'Kaufpreis', kind: 'num', key: 'preis', scope: 'f', unit: '€', width: 104 },
				{ label: 'Wohnfläche', kind: 'num', key: 'flaeche', scope: 'f', unit: 'm²', width: 64 },
				{ label: 'Zimmer', kind: 'num', key: 'zimmer', scope: 'f', unit: '', width: 48 },
				{ label: 'Stockwerk', kind: 'num', key: 'stock', scope: 'f', unit: cur.f.stock === 0 ? 'EG' : '', width: 48 },
				{ label: 'Baujahr', kind: 'num', key: 'baujahr', scope: 'f', unit: '', width: 88 },
				{ label: 'City / PLZ', kind: 'text', key: 'ort', scope: 'f' }
			] },
			{ title: 'Building and fittings', note: 'feeds the rules engine', fields: [
				{ label: 'Lift', kind: 'pick', key: 'lift', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Keller', kind: 'pick', key: 'keller', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Balkon / Terrasse', kind: 'pick', key: 'balkon', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Parkplatz', kind: 'pick', key: 'parkplatz', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Furnished', kind: 'pick', key: 'moebliert', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Heizungsart', kind: 'pick', key: 'heizung', scope: 'f', options: [['Fernwärme', 'Fernwärme'], ['Gas', 'Gas'], ['Elektro', 'Elektro'], ['Wärmepumpe', 'WP'], ['Pellets', 'Pellets'], ['other', 'other']] },
				{ label: 'HWB', kind: 'num', key: 'hwb', scope: 'f', unit: 'kWh', width: 88 },
				{ label: 'fGEE', kind: 'num', key: 'fgee', scope: 'f', unit: '', width: 88 }
			] },
			{ title: 'Running costs', note: 'per month', fields: [
				{ label: 'Betriebskosten', kind: 'num', key: 'bk', scope: 'f', unit: '€', width: 72 },
				{ label: 'Instandhaltungsrücklage', kind: 'num', key: 'ruecklage', scope: 'f', unit: '€', width: 72,
					derivedNote: cur.f.ruecklageInBk ? (c.hasArea ? 'modelled 0.90 €/m² = € ' + Math.round(0.9 * (cur.f.flaeche ?? 0)) : 'not modellable — Wohnfläche missing') : undefined },
				{ label: 'Rücklage folded into BK', kind: 'switch', key: 'ruecklageInBk', scope: 'f', onLabel: 'yes — split unknown', offLabel: 'no — stated separately' }
			] },
			{ title: 'Acquisition', note: '', fields: [
				{ label: 'Maklerprovision', kind: 'num', key: 'makler', scope: 'f', unit: '%', width: 56 },
				{ label: 'Vertragserrichtung', kind: 'num', key: 'vertrag', scope: 'f', unit: '%', width: 56 },
				{ label: 'Seller', kind: 'pick', key: 'verkaeufer', scope: 'f', options: [['private', 'private'], ['agency', 'agency']] },
				{ label: 'Doppelmakler disclosed', kind: 'pick', key: 'doppelmakler', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] },
				{ label: 'Wirtsch. Naheverhältnis', kind: 'pick', key: 'nahe', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] }
			] },
			{ title: 'Existing tenancy', note: cur.f.tenancy ? 'listing states a sitting tenant' : 'none in listing',
				fields: cur.f.tenancy ? [
					{ label: 'Nettomiete', kind: 'num', key: 'mieteNetto', scope: 'f', unit: '€', width: 72 },
					{ label: 'Lease end', kind: 'text', key: 'leaseEnd', scope: 'f' },
					{ label: 'Furnished', kind: 'pick', key: 'mieteMoebliert', scope: 'f', options: [['yes', 'yes'], ['no', 'no']] }
				] : [] }
		];
		return groups.filter((g) => g.fields.length);
	}
	const factGroups = $derived(buildFactGroups());

	const assumFields: FieldDef[] = [
		{ label: 'Expected Nettomiete', kind: 'num', key: 'miete', scope: 'a', unit: '€' },
		{ label: 'LTV', kind: 'num', key: 'ltv', scope: 'a', unit: '%' },
		{ label: 'Interest rate', kind: 'num', key: 'zins', scope: 'a', unit: '%' },
		{ label: 'Term', kind: 'num', key: 'laufzeit', scope: 'a', unit: 'yrs' },
		{ label: 'Vacancy rate', kind: 'num', key: 'leerstand', scope: 'a', unit: '%' },
		{ label: 'Maintenance', kind: 'num', key: 'instand', scope: 'a', unit: '€/mo' },
		{ label: 'Management', kind: 'num', key: 'verwaltung', scope: 'a', unit: '%' },
		{ label: 'Marginal tax rate', kind: 'num', key: 'steuer', scope: 'a', unit: '%' },
		{ label: 'Appreciation', kind: 'num', key: 'wertsteig', scope: 'a', unit: '%' },
		{ label: 'Hold', kind: 'num', key: 'halten', scope: 'a', unit: 'yrs' },
		{ label: 'Resident in Austria', kind: 'switch', key: 'resident', scope: 'a', onLabel: 'yes — losses offset salary', offLabel: 'no' }
	];

	function fieldValue(fd: FieldDef): unknown {
		return fd.scope === 'f' ? (cur.f as any)[fd.key] : (cur.a as any)[fd.key];
	}
	function fieldMissing(fd: FieldDef): boolean {
		const v = fieldValue(fd);
		return v === null || v === undefined || v === '';
	}
	// preis/makler/vertrag drive division (nkPct, yields, slider bounds) and can't go null —
	// clearing the input keeps the previous value instead of cascading NaN/Infinity. Reverting
	// to the same value is a no-op for Svelte's reactivity, so the input is resynced by hand —
	// otherwise the box would stay visibly blank even though the underlying state is fine.
	const NON_NULLABLE_FACT_KEYS = new Set<keyof Facts>(['preis', 'makler', 'vertrag']);
	function onFieldChange(fd: FieldDef, target: HTMLInputElement) {
		if (fd.scope === 'a') {
			setA(fd.key as keyof Assumptions, parseNum(target.value) ?? 0);
		} else {
			const key = fd.key as keyof Facts;
			const parsed = parseNum(target.value);
			const v = parsed === null && NON_NULLABLE_FACT_KEYS.has(key) ? (cur.f as any)[key] : parsed;
			setF(key, v);
		}
		target.value = String(fieldValue(fd) ?? '');
	}
	function onTextChange(fd: FieldDef, raw: string) {
		setF(fd.key as keyof Facts, raw || null);
	}
	function toggleSwitch(fd: FieldDef) {
		const v = fieldValue(fd) as boolean;
		fd.scope === 'f' ? setF(fd.key as keyof Facts, !v) : setA(fd.key as keyof Assumptions, !v);
	}

	interface SliderDef {
		label: string;
		key: keyof Assumptions | 'preis';
		min: number;
		max: number;
		step: number;
		fmt: (v: number) => string;
	}

	function buildSliderDefs(): SliderDef[] {
		return [
			{ label: 'Nettomiete', key: 'miete', min: c.hasArea ? Math.round(c.area * 8) : 200, max: c.hasArea ? Math.round(c.area * 24) : 2000, step: 5, fmt: eur },
			{ label: 'Kaufpreis', key: 'preis', min: Math.round((cur.f.preis * 0.6) / 1000) * 1000, max: Math.round((cur.f.preis * 1.4) / 1000) * 1000, step: 1000, fmt: eur },
			{ label: 'Interest rate', key: 'zins', min: 1.5, max: 7, step: 0.1, fmt: (v) => v.toFixed(1) + '%' },
			{ label: 'LTV', key: 'ltv', min: 0, max: 90, step: 1, fmt: (v) => v.toFixed(0) + '%' },
			{ label: 'Vacancy', key: 'leerstand', min: 0, max: 20, step: 0.5, fmt: (v) => v.toFixed(1) + '%' }
		];
	}
	const sliderDefs = $derived(buildSliderDefs());

	function sliderValue(s: SliderDef): number {
		return s.key === 'preis' ? cur.f.preis : (cur.a as any)[s.key];
	}
	function sliderOrig(s: SliderDef): number {
		return s.key === 'preis' ? origCur.f.preis : (origCur.a as any)[s.key];
	}
	function onSliderInput(s: SliderDef, raw: string) {
		const v = parseFloat(raw);
		s.key === 'preis' ? setF('preis', v) : setA(s.key as keyof Assumptions, v);
	}

	function lab(x: number, y: number, anchor: 'start' | 'middle' | 'end', color: string, size: number) {
		const tx = anchor === 'end' ? '-100%' : anchor === 'middle' ? '-50%' : '0';
		return `position:absolute; left:${((x / 760) * 100).toFixed(3)}%; top:${((y / 316) * 100).toFixed(3)}%; transform:translate(${tx},-50%); font-size:${size}px; color:${color}; white-space:nowrap; pointer-events:none; font-variant-numeric:tabular-nums lining-nums;`;
	}

	function rowStyles(kind: 'main' | 'sub' | 'total') {
		const heavy = kind === 'total', sub = kind === 'sub';
		return {
			row: `display:grid; grid-template-columns:1fr auto 96px; align-items:baseline; gap:8.4px; padding:${heavy ? '5px 0 4px' : '3px 0'}; border-bottom:1px solid ${heavy ? '#3f424d' : '#232532'}; ${heavy ? 'border-top:1px solid #3f424d; margin-top:2.8px;' : ''}`,
			label: `font-size:12px; color:${heavy ? '#e9e9ed' : sub ? '#9397ab' : '#cfd3e5'}; padding-left:${sub ? '11.2px' : '0'};`,
			note: 'font-size:10.5px; color:#9397ab;',
			val: `text-align:right; font-variant-numeric:tabular-nums lining-nums; font-size:${heavy ? '13.5px' : '12.5px'}; color:${heavy ? '#f3f5fe' : sub ? '#9397ab' : '#e4e7f5'};`
		};
	}

	const costRows = $derived([
		{ k: 'Kaufpreis', n: '', v: eur(c.price), kind: 'main' as const },
		...c.nk.map((x) => ({ k: x.k, n: x.n, v: eur(x.v), kind: 'sub' as const })),
		{ k: 'Nebenkosten total', n: pc(c.nkPct) + ' of price', v: eur(c.nkTotal), kind: 'main' as const },
		{ k: 'Total outlay', n: '', v: eur(stackTotal), kind: 'total' as const }
	]);

	const monthlyRows = $derived([
		{ k: 'Nettomiete', n: c.hasArea ? (c.rent / c.area).toFixed(1) + ' €/m²' : 'no basis', v: eur(c.rent), kind: 'main' as const },
		{ k: 'Vacancy', n: pc(cur.a.leerstand), v: '−' + eur(c.vac).replace('−', ''), kind: 'sub' as const },
		{ k: 'Instandhaltungsrücklage', n: c.ruecklageDerived ? (c.hasArea ? 'modelled 0.90 €/m²' : 'no basis — area missing') : 'stated', v: c.ruecklageDerived && !c.hasArea ? '—' : '−' + eur(c.ruecklage).replace('−', ''), kind: 'sub' as const },
		{ k: 'Maintenance', n: 'assumption', v: '−' + eur(cur.a.instand), kind: 'sub' as const },
		{ k: 'Management', n: cur.a.verwaltung === 0 ? 'self-managed' : pc(cur.a.verwaltung), v: cur.a.verwaltung === 0 ? '—' : '−' + eur(c.mgmt), kind: 'sub' as const },
		{ k: 'NOI', n: '', v: eur(c.noi), kind: 'main' as const },
		{ k: 'Annuität', n: pc(cur.a.zins) + ' / ' + cur.a.laufzeit + ' yrs', v: '−' + eur(c.pay), kind: 'main' as const },
		{ k: 'interest — burnt', n: '', v: '−' + eur(c.interest), kind: 'sub' as const },
		{ k: 'principal — retained', n: '', v: '−' + eur(c.principal), kind: 'sub' as const },
		{ k: 'Cash flow before tax', n: '', v: eurS(c.cf), kind: 'total' as const },
		{ k: cur.a.resident ? 'Tax effect' : 'Tax', n: 'Abschreibung ' + eur(c.depr) + ' / mo', v: eurS(-c.tax), kind: 'sub' as const },
		{ k: 'Cash flow after tax', n: '', v: eurS(c.cfTax), kind: 'total' as const }
	]);

	// h.cum sums pre-tax monthly cash flow (matches the mockup's own hold() math) — labelled
	// explicitly here since the month-one picture above splits pre/post-tax and this doesn't.
	const holdRows = $derived([
		{ k: 'Cumulative cash flow (pre-tax)', n: cur.a.halten + ' yrs', v: eurS(h.cum), kind: 'main' as const },
		{ k: 'Principal repaid', n: '', v: eur(h.princ), kind: 'main' as const },
		{ k: 'Projected value', n: pc(cur.a.wertsteig) + ' p.a.', v: eur(h.value), kind: 'main' as const },
		{ k: 'Selling costs', n: '3.6%', v: '−' + eur(h.sell), kind: 'sub' as const },
		{ k: 'Loan outstanding', n: '', v: '−' + eur(h.bal), kind: 'sub' as const },
		{ k: 'Net equity out', n: '', v: eur(h.netOut), kind: 'main' as const },
		{ k: 'Initial equity', n: '', v: eur(c.equity), kind: 'sub' as const },
		{ k: 'Total return on equity', n: cur.a.halten + ' yrs, pre-tax cash flow', v: pc(h.total, 0), kind: 'total' as const }
	]);

	const recoverSentence = $derived(
		h.recover === null
			? `Appreciation and amortisation do not recover the ${eur(c.nkTotal)} of acquisition costs within the ${cur.a.halten}-year hold — on these assumptions the Nebenkosten are still unearned at sale.`
			: h.recover <= cur.a.halten
				? `Appreciation and amortisation recover the ${eur(c.nkTotal)} of acquisition costs in year ${h.recover}, inside the ${cur.a.halten}-year hold.`
				: `Appreciation and amortisation recover the acquisition costs in year ${h.recover} — ${h.recover - cur.a.halten} years beyond the intended hold.`
	);

	const stackParts = $derived(
		[{ k: 'Kaufpreis', v: c.price, fill: '#9397ab' }].concat(
			c.nk.map((x, i) => ({ k: x.k, v: x.v, fill: ['#423a6a', '#5d5294', '#796cbf', '#3f424d', '#292b31', '#9397ab'][i] }))
		)
	);

	const objectLine = $derived(
		screen === 'list'
			? KASE_ORDER.length + ' listings'
			: cur.label + ' — ' + (c.hasArea ? cur.f.flaeche + ' m²' : 'Wohnfläche not stated') + ', ' + (cur.f.zimmer === null ? 'Zimmer not stated' : cur.f.zimmer + ' Zimmer')
	);

	/* ---------- listings comparison table ---------- */

	const LIST_COLS = 'minmax(0,1.5fr) minmax(0,96px) minmax(0,44px) minmax(0,74px) minmax(0,88px) minmax(0,100px) minmax(0,120px) minmax(0,1.1fr)';

	function chip(label: string, strong: boolean) {
		return { label, style: `border:1px solid ${strong ? '#5d5294' : '#3f424d'}; border-radius:3px; padding:1px 6px; font-size:11px; color:${strong ? '#d2cefd' : '#9397ab'};` };
	}

	interface ListRow {
		id: Kase; analysed: boolean; label: string; meta: string; edge: string;
		numStyle: string; priceTxt: string; areaTxt: string; sqmTxt: string; rentTxt: string;
		cfTxt: string; cfStyle: string; gapTxt: string; gapSub: string;
		chips: { label: string; style: string }[];
		sortVals: Record<SortKey, string | number | null>;
	}

	function buildListRows(): ListRow[] {
		const muted = 'text-align:right; font-variant-numeric:tabular-nums lining-nums; font-size:12.5px; color:#9397ab;';
		const live = 'text-align:right; font-variant-numeric:tabular-nums lining-nums; font-size:12.5px; color:#e4e7f5;';
		return KASE_ORDER.map((id) => {
			const cs = data[id];
			const cf2 = cs.f, ca = cs.a;
			const analysed = phases[id] !== 'paste';
			const cc = calc(cf2, ca);
			const fl = rules(cf2, ca, cc);
			const nb = fl.filter((x) => x.sev === 'blocker').length;
			const nw = fl.filter((x) => x.sev === 'warning').length;
			const g = cc.bePrice - cf2.preis;
			const gPct = (g / cf2.preis) * 100;
			const chips = analysed
				? [nb ? chip(nb + (nb === 1 ? ' blocker' : ' blockers'), true) : chip('no blockers', false)]
						.concat(nw ? [chip(nw + (nw === 1 ? ' warning' : ' warnings'), false)] : [])
						.concat(cs.provider.fallback ? [chip('fallback parser', true)] : [])
				: [{ label: 'not analysed', style: 'border:1px dashed #7969b8; border-radius:3px; padding:1px 6px; font-size:11px; color:#b5abfc; background:repeating-linear-gradient(135deg,#292b31 0 5px,#2b2741 5px 10px);' }];
			const meta = [
				cf2.baujahr === null ? 'Baujahr not stated' : 'Baujahr ' + cf2.baujahr,
				cf2.heizung,
				cf2.zimmer === null ? 'Zimmer not stated' : cf2.zimmer + ' Zimmer',
				cf2.tenancy ? 'sitting tenant' : 'vacant'
			].join(' · ');
			return {
				id, analysed, label: cs.label, meta,
				edge: analysed ? (nb ? '#9184d9' : '#292b31') : '#3f424d',
				numStyle: analysed ? live : muted,
				priceTxt: eur(cf2.preis),
				areaTxt: cc.hasArea ? String(cf2.flaeche) : '—',
				sqmTxt: cc.hasArea ? eur(cf2.preis / cc.area) : '—',
				rentTxt: analysed ? eur(ca.miete) : '—',
				cfTxt: analysed ? eurS(cc.cf) : '—',
				cfStyle: `text-align:right; font-variant-numeric:tabular-nums lining-nums; font-size:13.5px; color:${analysed ? '#f3f5fe' : '#9397ab'};`,
				gapTxt: analysed ? pc(gPct, 0) : '—',
				gapSub: analysed ? eur(cc.bePrice) : 'run extraction',
				chips,
				sortVals: {
					label: cs.label, price: cf2.preis, sqm: cc.hasArea ? cf2.preis / cc.area : null,
					rent: analysed ? ca.miete : null, cf: analysed ? cc.cf : null, gap: analysed ? gPct : null,
					// one blocker outranks any number of warnings for sort purposes
					flags: nb * 10 + nw
				}
			};
		});
	}

	const listRows = $derived(
		buildListRows().sort((x, y) => {
			if (x.analysed !== y.analysed) return x.analysed ? -1 : 1;
			const av = x.sortVals[sortKey];
			const bv = y.sortVals[sortKey];
			if (typeof av === 'string') return sortDir * av.localeCompare(bv as string);
			return sortDir * ((av === null ? -Infinity : av) - (bv === null ? -Infinity : (bv as number)));
		})
	);

	const listHead = $derived(
		([
			['Object', 'label', 'left'], ['Kaufpreis', 'price', 'right'], ['m²', null, 'right'],
			['€/m²', 'sqm', 'right'], ['Nettomiete', 'rent', 'right'], ['Cash flow', 'cf', 'right'],
			['Break-even vs asking', 'gap', 'right'], ['Flags', 'flags', 'right']
		] as [string, SortKey | null, 'left' | 'right'][]).map(([label, key, align]) => ({
			label,
			onSort: key ? () => { sortDir = sortKey === key ? (-sortDir as 1 | -1) : (key === 'label' ? 1 : -1); sortKey = key; } : () => {},
			style: `cursor:${key ? 'pointer' : 'default'}; border:0; background:transparent; padding:0; text-align:${align}; font-size:11px; letter-spacing:0.01em; color:${key && key === sortKey ? '#e4e7f5' : '#9397ab'}; ${align === 'right' ? 'justify-self:end;' : ''}`
		}))
	);

	const sortLabel: Record<SortKey, string> = { label: 'object', price: 'Kaufpreis', sqm: '€/m²', rent: 'Nettomiete', cf: 'cash flow', gap: 'break-even gap', flags: 'blockers' };
	const listFoot = $derived('Sorted by ' + sortLabel[sortKey] + (sortDir < 0 ? ', descending' : ', ascending') + '. Un-analysed listings stay at the bottom.');
	const listIntro = 'Every listing pasted so far, underwritten on the same assumptions. Cash flow is month one after Annuität; break-even is the price at which it reaches zero. Open one to edit its fields.';
</script>

<svelte:head>
	<title>Prüfbericht — Underwriting</title>
</svelte:head>

<div style="min-height:100vh; background:#161826; font-variant-numeric:tabular-nums lining-nums;">
	<div style="position:sticky; top:0; z-index:10; display:flex; align-items:center; gap:11.2px; padding:9px 20px 8px; background:#161826; border-bottom:1px solid #292b31;">
		<button type="button" onclick={() => (screen = 'list')} style="cursor:pointer; border:0; background:transparent; padding:0; font-weight:500; font-size:13px; letter-spacing:-0.01em; color:{screen === 'list' ? '#e9e9ed' : '#9397ab'};">Prüfbericht</button>
		{#if screen !== 'list'}
			<span style="color:#3f424d; font-size:12px;">/</span>
		{/if}
		<span style="color:#9397ab; font-size:12px;">{objectLine}</span>
		<div style="flex:1;"></div>
		{#if screen !== 'list'}
			<div style="display:flex; gap:2px; border:1px solid #3f424d; border-radius:4px; padding:2px;">
				<button type="button" onclick={() => (screen = 'input')} style="cursor:pointer; border:0; border-radius:3px; padding:3px 9px; font-size:11.5px; background:{screen === 'input' ? '#3f424d' : 'transparent'}; color:{screen === 'input' ? '#f3f5fe' : '#9397ab'};">Input</button>
				<button type="button" onclick={() => (screen = 'result')} style="cursor:pointer; border:0; border-radius:3px; padding:3px 9px; font-size:11.5px; background:{screen === 'result' ? '#3f424d' : 'transparent'}; color:{screen === 'result' ? '#f3f5fe' : '#9397ab'};">Result</button>
			</div>
		{/if}
	</div>

	{#if screen === 'list'}
		<div style="max-width:1440px; margin:0 auto; padding:22.4px 20px 80px;">
			<h4 style="margin:0 0 4px; font-size:20px;">Listings</h4>
			<p style="margin:0 0 16.8px; color:#9397ab; font-size:13px; max-width:66ch;">{listIntro}</p>
			<div style="display:grid; grid-template-columns:{LIST_COLS}; align-items:end; gap:11.2px; padding:0 11.2px 4px; border-bottom:1px solid #3f424d;">
				{#each listHead as h}
					<button type="button" onclick={h.onSort} style={h.style}>{h.label}</button>
				{/each}
			</div>
			{#each listRows as r}
				<div role="button" tabindex="0" onclick={() => openListing(r.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openListing(r.id))} style="display:grid; grid-template-columns:{LIST_COLS}; align-items:baseline; gap:11.2px; padding:9px 11.2px; border-bottom:1px solid #232532; cursor:pointer; border-left:2px solid {r.edge};">
					<div>
						<div style="font-size:13.5px; color:#f3f5fe;">{r.label}</div>
						<div style="color:#9397ab; font-size:11px; margin-top:1.4px;">{r.meta}</div>
					</div>
					<span style={r.numStyle}>{r.priceTxt}</span>
					<span style={r.numStyle}>{r.areaTxt}</span>
					<span style={r.numStyle}>{r.sqmTxt}</span>
					<span style={r.numStyle}>{r.rentTxt}</span>
					<span style={r.cfStyle}>{r.cfTxt}</span>
					<div>
						<div style={r.numStyle}>{r.gapTxt}</div>
						<div style="color:#9397ab; font-size:11px; text-align:right;">{r.gapSub}</div>
					</div>
					<div style="display:flex; flex-wrap:wrap; gap:4px; justify-content:flex-end;">
						{#each r.chips as chp}
							<span style={chp.style}>{chp.label}</span>
						{/each}
					</div>
				</div>
			{/each}
			<p style="margin:16.8px 0 0; color:#9397ab; font-size:11.5px;">{listFoot}</p>
		</div>
	{/if}

	{#if screen === 'input' && phase === 'paste'}
		<div style="max-width:760px; margin:0 auto; padding:56px 20px 80px;">
			<h4 style="margin:0 0 4px; font-size:20px;">Paste listing</h4>
			<p style="margin:0 0 16.8px; color:#9397ab; font-size:13px; max-width:60ch;">Full text of the Inserat — description, Objektdaten table, Betriebskosten, Provision. Images and contact blocks can stay in; they are ignored.</p>
			<textarea value={pastes[kase]} onchange={(e) => (pastes[kase] = (e.target as HTMLTextAreaElement).value)} spellcheck="false" style="width:100%; min-height:340px; resize:vertical; padding:11.2px 12px; background:#232532; color:#e4e7f5; border:1px solid #3f424d; border-radius:4px; font-size:12.5px; line-height:1.6;"></textarea>
			<div style="display:flex; align-items:center; gap:16.8px; margin-top:11.2px;">
				<button type="button" class="btn btn-primary" onclick={analyse} style="font-size:13px; padding:7px 14px;">Analyse listing</button>
				<span style="color:#9397ab; font-size:11.5px;">Extraction runs against {kase === 'favoriten' ? 'the primary model, then a local parser if it times out' : 'claude-sonnet-4.5'}</span>
			</div>
		</div>
	{/if}

	{#if screen === 'input' && phase === 'extracting'}
		<div style="max-width:760px; margin:0 auto; padding:120px 20px;">
			<div style="display:flex; align-items:baseline; gap:11.2px; font-size:13px;">
				<span style="color:#9397ab;">Extracting</span>
				<span style="color:#cfd3e5;">{cur.provider.name}</span>
			</div>
			<div style="height:2px; margin-top:11.2px; background:#292b31; overflow:hidden;">
				<div style="height:2px; width:62%; background:#796cbf;"></div>
			</div>
			<div style="margin-top:8.4px; color:#9397ab; font-size:11.5px;">Objektdaten → Betriebskosten → Provision → claim detection</div>
		</div>
	{/if}

	{#if screen === 'input' && phase === 'extracted'}
		<div style="max-width:1280px; margin:0 auto; padding:16.8px 20px 80px;">
			<div style="display:flex; align-items:baseline; gap:11.2px; padding:7px 11.2px; border:1px solid {cur.provider.fallback ? '#5d5294' : '#3f424d'}; border-left:2px solid {cur.provider.fallback ? '#5d5294' : '#3f424d'}; border-radius:3px; background:#232532;">
				<span style="color:#9397ab; font-size:11.5px;">Extraction</span>
				<span style="color:#e4e7f5; font-size:12px;">{cur.provider.name}</span>
				<span style="color:#9397ab; font-size:11.5px;">{cur.provider.timing}</span>
				<div style="flex:1;"></div>
				<span style="font-size:11.5px; color:{cur.provider.fallback ? '#d2cefd' : '#9397ab'};">{cur.provider.fallback ? 'Fallback parser answered — field coverage is partial and every value below should be read as unverified.' : 'All fields returned with source spans.'}</span>
			</div>

			<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(330px, 1fr)); gap:16.8px 22.4px; margin-top:16.8px; align-items:start;">
				{#each factGroups as g}
					<div>
						<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
							<span style="font-weight:500; font-size:13px;">{g.title}</span>
							<span style="color:#9397ab; font-size:11px;">{g.note}</span>
						</div>
						{#each g.fields as fd}
							{@const missing = fieldMissing(fd)}
							{@const fieldId = fd.scope + '-' + fd.key}
							<div style="display:grid; grid-template-columns:150px 1fr; align-items:center; gap:8.4px; min-height:27px; border-bottom:1px solid #232532;">
								{#if fd.kind === 'num' || fd.kind === 'text'}
									<label for={fieldId} style="color:#9397ab; font-size:12px;">{fd.label}</label>
								{:else}
									<span style="color:#9397ab; font-size:12px;">{fd.label}</span>
								{/if}
								<div style="display:flex; align-items:center; gap:5.6px;">
									{#if fd.kind === 'num'}
										<input id={fieldId} type="text" inputmode="decimal" value={fieldValue(fd) ?? ''} onchange={(e) => onFieldChange(fd, e.target as HTMLInputElement)} placeholder="not stated" style={inputStyle(missing, fd.width ?? 92)} />
										<span style="color:#9397ab; font-size:11px; min-width:26px;">{fd.unit}</span>
									{:else if fd.kind === 'text'}
										<input id={fieldId} type="text" value={fieldValue(fd) ?? ''} onchange={(e) => onTextChange(fd, (e.target as HTMLInputElement).value)} placeholder="not stated" style={inputStyle(missing, 170)} />
									{:else if fd.kind === 'pick'}
										<div style="display:flex; flex-wrap:wrap; gap:2px; padding:2px; border:1px {missing ? 'dashed #5d5294' : 'solid #3f424d'}; border-radius:4px; background:{missing ? '#2b2741' : 'transparent'};">
											{#each fd.options ?? [] as [val, label]}
												<button type="button" onclick={() => setF(fd.key as keyof Facts, val)} style="cursor:pointer; border:0; border-radius:3px; padding:2px 7px; font-size:11.5px; background:{fieldValue(fd) === val ? '#3f424d' : 'transparent'}; color:{fieldValue(fd) === val ? '#f3f5fe' : '#9397ab'};">{label}</button>
											{/each}
										</div>
									{:else if fd.kind === 'switch'}
										<button type="button" onclick={() => toggleSwitch(fd)} style="cursor:pointer; border:1px solid {fieldValue(fd) ? '#5d5294' : '#3f424d'}; border-radius:3px; padding:2px 8px; font-size:11.5px; background:{fieldValue(fd) ? '#2b2741' : 'transparent'}; color:{fieldValue(fd) ? '#d2cefd' : '#9397ab'};">{fieldValue(fd) ? fd.onLabel : fd.offLabel}</button>
									{/if}
									{#if missing && fd.kind !== 'switch'}
										<span style="color:#b5abfc; font-size:10.5px; letter-spacing:0.02em;">not stated</span>
									{/if}
									{#if fd.derivedNote}
										<span style="color:#9397ab; font-size:10.5px;">{fd.derivedNote}</span>
									{/if}
								</div>
							</div>
						{/each}
					</div>
				{/each}
			</div>

			<div style="margin-top:22.4px;">
				<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
					<span style="font-weight:500; font-size:13px;">Verify these claims</span>
					<span style="color:#9397ab; font-size:11px;">{cur.claims.length} unverified assertions, quoted as written</span>
				</div>
				{#each cur.claims as cl, i}
					{@const on = !!checked[kase + i]}
					<div style="display:grid; grid-template-columns:18px 1fr; gap:11.2px; padding:9px 0; border-bottom:1px solid #232532;">
						<button type="button" onclick={() => (checked[kase + i] = !on)} style="width:18px; height:18px; cursor:pointer; border:1px solid {on ? '#5d5294' : '#9397ab'}; border-radius:2px; background:{on ? '#2b2741' : 'transparent'}; color:#d2cefd; font-size:11px; line-height:1; padding:0;">{on ? '✓' : ''}</button>
						<div>
							<div style="font-size:13px; line-height:1.45; color:{on ? '#9397ab' : '#e4e7f5'}; text-decoration:{on ? 'line-through' : 'none'};">{cl.q}</div>
							<div style="color:#9397ab; font-size:11.5px; margin-top:2.8px;">{cl.why}</div>
						</div>
					</div>
				{/each}
			</div>

			<div style="margin-top:22.4px;">
				<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
					<span style="font-weight:500; font-size:13px;">Assumptions</span>
					<span style="color:#9397ab; font-size:11px;">defaults pre-filled, all editable</span>
				</div>
				<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:0 22.4px;">
					{#each assumFields as fd}
						{@const fieldId = fd.scope + '-' + fd.key}
						<div style="display:grid; grid-template-columns:1fr auto; align-items:center; gap:8.4px; min-height:27px; border-bottom:1px solid #232532;">
							{#if fd.kind === 'num'}
								<label for={fieldId} style="color:#9397ab; font-size:12px;">{fd.label}</label>
							{:else}
								<span style="color:#9397ab; font-size:12px;">{fd.label}</span>
							{/if}
							<div style="display:flex; align-items:center; gap:5.6px;">
								{#if fd.kind === 'num'}
									<input id={fieldId} type="text" inputmode="decimal" value={fieldValue(fd)} onchange={(e) => onFieldChange(fd, e.target as HTMLInputElement)} style={inputStyle(false, 76)} />
									<span style="color:#9397ab; font-size:11px; min-width:26px;">{fd.unit}</span>
								{:else if fd.kind === 'switch'}
									<button type="button" onclick={() => toggleSwitch(fd)} style="cursor:pointer; border:1px solid {fieldValue(fd) ? '#5d5294' : '#3f424d'}; border-radius:3px; padding:2px 8px; font-size:11.5px; background:{fieldValue(fd) ? '#2b2741' : 'transparent'}; color:{fieldValue(fd) ? '#d2cefd' : '#9397ab'};">{fieldValue(fd) ? fd.onLabel : fd.offLabel}</button>
								{/if}
							</div>
						</div>
					{/each}
				</div>
			</div>

			<div style="display:flex; align-items:center; gap:16.8px; margin-top:22.4px;">
				<button type="button" class="btn btn-primary" onclick={() => (screen = 'result')} style="font-size:13px; padding:7px 14px;">Compute result</button>
				<span style="color:#9397ab; font-size:11.5px;">{blockers.length ? blockers.length + ' blocker rules will fire' : 'no blockers pending'}</span>
			</div>
		</div>
	{/if}

	{#if screen === 'result'}
		<div style="max-width:1440px; margin:0 auto; padding:16.8px 20px 80px;">
			{#if blockers.length > 0}
				<div style="border:1px solid #9184d9; border-left:3px solid #9184d9; border-radius:3px; background:#2b2741; padding:9px 12px; margin-bottom:11.2px;">
					<div style="display:flex; align-items:baseline; gap:8.4px;">
						<span style="color:#d2cefd; font-weight:500; font-size:13px;">{blockers.length} {blockers.length === 1 ? 'blocker unresolved' : 'blockers unresolved'}</span>
						<span style="color:#b5abfc; font-size:12px;">— the figures below are conditional and the yield is withheld</span>
					</div>
					<div style="display:flex; flex-wrap:wrap; gap:5.6px; margin-top:5.6px;">
						{#each blockers as b}
							<span style="border:1px solid #5d5294; border-radius:3px; padding:1px 6px; color:#d2cefd; font-size:11.5px;">{b.title}</span>
						{/each}
					</div>
				</div>
			{/if}

			<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(210px, 1fr)); gap:0; border:1px solid #3f424d; border-radius:3px; overflow:hidden;">
				<div style="padding:11.2px 14px; border-right:1px solid #292b31;">
					<div style="color:#9397ab; font-size:11.5px;">Monthly cash flow</div>
					<div style="font-size:34px; line-height:1.1; letter-spacing:-0.02em; margin:2.8px 0; color:#e9e9ed;">{eurS(c.cf)}</div>
					<div style="color:#9397ab; font-size:11.5px;">{eurS(c.cfTax)} after tax at {pc(cur.a.steuer, 0)}{cur.a.resident ? ', losses offset salary' : ''}</div>
				</div>
				<div style="padding:11.2px 14px; border-right:1px solid #292b31;">
					<div style="color:#9397ab; font-size:11.5px;">Break-even purchase price</div>
					<div style="font-size:34px; line-height:1.1; letter-spacing:-0.02em; color:#e9e9ed; margin:2.8px 0;">{eur(c.bePrice)}</div>
					<div style="color:#9397ab; font-size:11.5px;">{gap < 0 ? eur(-gap) + ' below asking (' + pc((-gap / cur.f.preis) * 100, 0) + ')' : eur(gap) + ' above asking'}</div>
				</div>
				<div style="padding:11.2px 14px; border-right:1px solid #292b31;">
					<div style="color:#9397ab; font-size:11.5px;">Asking price</div>
					<div style="font-size:34px; line-height:1.1; letter-spacing:-0.02em; color:#b2b6ca; margin:2.8px 0;">{eur(cur.f.preis)}</div>
					<div style="color:#9397ab; font-size:11.5px;">{c.hasArea ? eur(cur.f.preis / c.area) + ' / m²' : 'no €/m² — Wohnfläche missing'}, total outlay {eur(stackTotal)}</div>
				</div>
				<div style="padding:11.2px 14px;">
					<div style="color:#9397ab; font-size:11.5px;">Yield</div>
					{#if blockers.length === 0}
						<div style="display:flex; gap:16.8px; margin:5.6px 0 0;">
							<div>
								<div style="font-size:19px; color:#e4e7f5;">{pc(c.grossYield)}</div>
								<div style="color:#9397ab; font-size:11px;">gross</div>
							</div>
							<div>
								<div style="font-size:19px; color:#e4e7f5;">{pc(c.netYield)}</div>
								<div style="color:#9397ab; font-size:11px;">net on total outlay</div>
							</div>
						</div>
					{:else}
						<div style="margin-top:5.6px; color:#b5abfc; font-size:12px; line-height:1.45;">Withheld until blockers resolve.</div>
						<div style="color:#9397ab; font-size:11px;">A yield computed over an unknown Baujahr and an unknown Rücklage is not a number.</div>
					{/if}
				</div>
			</div>

			<div style="display:grid; grid-template-columns:minmax(0,1fr) minmax(0,1.25fr); gap:22.4px; margin-top:22.4px; align-items:start;">
				<div>
					<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
						<span style="font-weight:500; font-size:13px;">Cost stack</span>
						<span style="color:#9397ab; font-size:11px;">day one</span>
					</div>
					<div style="display:flex; height:16px; margin:9px 0 4px; border:1px solid #3f424d;">
						{#each stackParts as s}
							<div title={s.k} style="width:{((s.v / stackTotal) * 100).toFixed(2)}%; background:{s.fill}; border-right:1px solid #161826;"></div>
						{/each}
					</div>
					<div style="display:flex; justify-content:space-between; color:#9397ab; font-size:11px; margin-bottom:8.4px;">
						<span>Kaufpreis {pc((c.price / stackTotal) * 100)}</span>
						<span>Nebenkosten {pc((c.nkTotal / c.price) * 100)} of price</span>
					</div>
					{#each costRows as r}
						{@const s = rowStyles(r.kind)}
						<div style={s.row}>
							<span style={s.label}>{r.k}</span>
							<span style={s.note}>{r.n}</span>
							<span style={s.val}>{r.v}</span>
						</div>
					{/each}
					<div style="display:flex; height:16px; margin:14px 0 4px; border:1px solid #3f424d;">
						<div style="width:{((c.equity / (c.equity + c.loan)) * 100).toFixed(2)}%; background:#796cbf;"></div>
						<div style="flex:1; background:#3f424d;"></div>
					</div>
					<div style="display:flex; justify-content:space-between; font-size:11.5px;">
						<span style="color:#cfd3e5;">Equity required {eur(c.equity)}</span>
						<span style="color:#9397ab;">Loan {eur(c.loan)} at {pc(cur.a.ltv, 0)} LTV</span>
					</div>

					<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d; margin-top:22.4px;">
						<span style="font-weight:500; font-size:13px;">Monthly picture</span>
						<span style="color:#9397ab; font-size:11px;">first month, {pc(cur.a.zins)} fixed</span>
					</div>
					{#each monthlyRows as r}
						{@const s = rowStyles(r.kind)}
						<div style={s.row}>
							<span style={s.label}>{r.k}</span>
							<span style={s.note}>{r.n}</span>
							<span style={s.val}>{r.v}</span>
						</div>
					{/each}
					<div style="display:flex; height:12px; margin-top:9px; border:1px solid #3f424d;">
						<div style="width:{((c.interest / c.pay) * 100).toFixed(2)}%; background:#796cbf;"></div>
						<div style="flex:1; background:#3f424d;"></div>
					</div>
					<div style="display:flex; justify-content:space-between; font-size:11px; margin-top:2.8px;">
						<span style="color:#cfd3e5;">Interest {eur(c.interest)} ({pc((c.interest / c.pay) * 100, 0)})</span>
						<span style="color:#9397ab;">Principal {eur(c.principal)}</span>
					</div>
				</div>

				<div>
					<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
						<span style="font-weight:500; font-size:13px;">Live controls</span>
						<span style="color:#9397ab; font-size:11px;">tick marks the extracted value</span>
					</div>
					<div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(215px,1fr)); gap:0 22.4px; margin-top:5.6px;">
						{#each sliderDefs as s}
							{@const val = sliderValue(s)}
							{@const ref = sliderOrig(s)}
							{@const rpct = ((ref - s.min) / (s.max - s.min)) * 100}
							{@const moved = Math.abs(val - ref) > s.step / 2}
							<div style="padding:4px 0 2.8px;">
								<div style="display:flex; align-items:baseline; justify-content:space-between;">
									<span style="color:#9397ab; font-size:12px;">{s.label}</span>
									<span style="color:#e4e7f5; font-size:13px;">{s.fmt(val)}</span>
								</div>
								<div style="position:relative; padding-top:2px;">
									<input type="range" min={s.min} max={s.max} step={s.step} value={val} oninput={(e) => onSliderInput(s, (e.target as HTMLInputElement).value)} aria-label={s.label} />
									<div style="position:absolute; top:1px; left:{rpct.toFixed(2)}%; width:1px; height:9px; background:#9184d9; pointer-events:none;"></div>
								</div>
								<div style="display:flex; justify-content:space-between; color:#9397ab; font-size:10.5px;">
									<span>{s.fmt(s.min)}</span>
									<span style="color:{moved ? '#b5abfc' : '#9397ab'}; font-size:10.5px;">{moved ? (val > ref ? '+' : '−') + s.fmt(Math.abs(val - ref)).replace('−', '') + ' vs listed' : 'at listed value'}</span>
									<span>{s.fmt(s.max)}</span>
								</div>
							</div>
						{/each}
					</div>

					<div style="display:flex; align-items:baseline; gap:11.2px; padding-bottom:4px; border-bottom:1px solid #3f424d; margin-top:16.8px;">
						<span style="font-weight:500; font-size:13px;">Cash flow against {sweep === 'rent' ? 'Nettomiete' : 'Kaufpreis'}</span>
						<div style="flex:1;"></div>
						<div style="display:flex; gap:2px; border:1px solid #3f424d; border-radius:4px; padding:2px;">
							<button type="button" onclick={() => (sweep = 'rent')} style="cursor:pointer; border:0; border-radius:3px; padding:3px 9px; font-size:11.5px; background:{sweep === 'rent' ? '#3f424d' : 'transparent'}; color:{sweep === 'rent' ? '#f3f5fe' : '#9397ab'};">Nettomiete</button>
							<button type="button" onclick={() => (sweep = 'price')} style="cursor:pointer; border:0; border-radius:3px; padding:3px 9px; font-size:11.5px; background:{sweep === 'price' ? '#3f424d' : 'transparent'}; color:{sweep === 'price' ? '#f3f5fe' : '#9397ab'};">Kaufpreis</button>
						</div>
					</div>
					<div style="position:relative; margin-top:8.4px;">
						<svg viewBox="0 0 760 316" width="100%" style="display:block;" role="img" aria-label="Cash flow versus {sweep === 'rent' ? 'Nettomiete' : 'Kaufpreis'}, {ch.crossLabel}">
							<rect x={ch.plotX} y={ch.zeroY} width={ch.plotW} height={ch.belowH} fill="rgba(145,132,217,0.11)"></rect>
							{#if ch.hasBand}
								<rect x={ch.bandX} y={ch.plotY} width={ch.bandW} height={ch.plotH} fill="rgba(147,151,171,0.10)"></rect>
							{/if}
							{#each ch.yTicks as t}
								<line x1={ch.plotX} y1={t.pos} x2={ch.plotR} y2={t.pos} stroke="#232532" stroke-width="1"></line>
							{/each}
							<line x1={ch.plotX} y1={ch.zeroY} x2={ch.plotR} y2={ch.zeroY} stroke="#9184d9" stroke-width="1.5"></line>
							<path d={ch.path} fill="none" stroke="#cfd3e5" stroke-width="1.75"></path>
							{#if ch.hasCross}
								<circle cx={ch.crossX} cy={ch.zeroY} r="3.5" fill="#9184d9"></circle>
							{/if}
							<line x1={ch.markX} y1={ch.markY} x2={ch.markX} y2={ch.axisY} stroke="#75798c" stroke-width="1" stroke-dasharray="2 3"></line>
							<circle cx={ch.markX} cy={ch.markY} r="4" fill="#161826" stroke="#e9e9ed" stroke-width="1.5"></circle>
							<line x1={ch.plotX} y1={ch.axisY} x2={ch.plotR} y2={ch.axisY} stroke="#3f424d" stroke-width="1"></line>
						</svg>
						<div style={lab(ch.plotR, ch.zeroY - 9, 'end', '#b5abfc', 10.5)}>break-even</div>
						{#if ch.hasBand}
							<div style={lab(ch.bandX + 6, ch.plotY + 9, 'start', '#9397ab', 10.5)}>{ch.bandLabel}</div>
						{/if}
						{#each ch.yTicks as t}
							<div style={lab(ch.plotX - 8, t.pos, 'end', '#9397ab', 10.5)}>{t.label}</div>
						{/each}
						{#each ch.xTicks as t, i}
							<div style={lab(t.pos, ch.axisY + 13, i === 0 ? 'start' : i === ch.xTicks.length - 1 ? 'end' : 'middle', '#9397ab', 10.5)}>{t.label}</div>
						{/each}
						{#if ch.hasCross}
							<div style={lab(ch.crossX + (ch.crossFlip ? -9 : 9), ch.zeroY + 14, ch.crossFlip ? 'end' : 'start', '#d2cefd', 12)}>{ch.crossLabel}</div>
						{/if}
						<div style={lab(ch.markX + (ch.markFlip ? -10 : 10), ch.markY - 14, ch.markFlip ? 'end' : 'start', '#e9e9ed', 12)}>{ch.markLabel}</div>
					</div>

					<details style="margin-top:8.4px;">
						<summary style="cursor:pointer; color:#9397ab; font-size:11px;">Sweep data table</summary>
						<div style="overflow-x:auto; margin-top:5.6px;">
							<table class="table">
								<thead><tr><th>{sweep === 'rent' ? 'Nettomiete' : 'Kaufpreis'}</th><th>Cash flow</th></tr></thead>
								<tbody>
									{#each ch.xTicks as t}
										<tr><td>{t.label}</td><td>{t.cfLabel}</td></tr>
									{/each}
								</tbody>
							</table>
						</div>
					</details>
				</div>
			</div>

			<div style="display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1fr); gap:22.4px; margin-top:22.4px; align-items:start;">
				<div>
					<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
						<span style="font-weight:500; font-size:13px;">Flags</span>
						<span style="color:#9397ab; font-size:11px;">{plural(blockers.length, 'blocker')}, {plural(flags.filter((x) => x.sev === 'warning').length, 'warning')}, {plural(flags.filter((x) => x.sev === 'positive').length, 'positive')}</span>
					</div>
					{#each flags as f}
						<div style="padding:8.4px 0 9px 11.2px; border-bottom:1px solid #232532; border-left:{f.sev === 'blocker' ? '2px solid #9184d9' : f.sev === 'warning' ? '2px solid #9397ab' : '2px solid #292b31'};">
							<div style="display:flex; align-items:baseline; gap:8.4px;">
								<span style="font-size:10.5px; color:{sevColor[f.sev]}; min-width:52px;">{f.sev}</span>
								<span style="font-size:13px; font-weight:500; color:{f.sev === 'blocker' ? '#f3f5fe' : f.sev === 'positive' ? '#b2b6ca' : '#e9e9ed'};">{f.title}</span>
							</div>
							<div style="color:#9397ab; font-size:12px; line-height:1.45; margin-top:2.8px; max-width:78ch;">{f.why}</div>
							{#if f.docs.length > 0}
								<div style="display:flex; align-items:baseline; gap:8.4px; margin-top:5.6px;">
									<span style="color:#9397ab; font-size:10.5px; min-width:52px;">Obtain</span>
									<div style="display:flex; flex-wrap:wrap; gap:5.6px;">
										{#each f.docs as d}
											<span style="border:1px solid {f.sev === 'blocker' ? '#5d5294' : '#3f424d'}; border-radius:3px; padding:1.5px 7px; font-size:11.5px; color:{f.sev === 'blocker' ? '#d2cefd' : '#cfd3e5'};">{d}</span>
										{/each}
									</div>
								</div>
							{/if}
						</div>
					{/each}
				</div>

				<div>
					<div style="display:flex; align-items:baseline; gap:8.4px; padding-bottom:4px; border-bottom:1px solid #3f424d;">
						<span style="font-weight:500; font-size:13px;">Hold period</span>
						<span style="color:#9397ab; font-size:11px;">{cur.a.halten} years, rent held flat</span>
					</div>
					{#each holdRows as r}
						{@const s = rowStyles(r.kind)}
						<div style={s.row}>
							<span style={s.label}>{r.k}</span>
							<span style={s.note}>{r.n}</span>
							<span style={s.val}>{r.v}</span>
						</div>
					{/each}
					<p style="margin:11.2px 0 0; color:#cfd3e5; font-size:12.5px; line-height:1.5; max-width:52ch;">{recoverSentence}</p>
				</div>
			</div>
		</div>
	{/if}
</div>
