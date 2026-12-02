import { useState } from "react";

function toDateKey(date) {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
}

function rangeForPreset(preset, now = new Date()) {
	const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
	const start = new Date(today);
	const end = new Date(today);
	if (preset === "Yesterday") {
		start.setDate(start.getDate() - 1);
		end.setDate(end.getDate() - 1);
	}
	if (preset === "Last 7 days") start.setDate(start.getDate() - 6);
	if (preset === "Last 30 days") start.setDate(start.getDate() - 29);
	if (preset === "This month") start.setDate(1);
	if (preset === "Last month") {
		start.setMonth(start.getMonth() - 1, 1);
		end.setDate(0);
	}
	return { preset, startDate: toDateKey(start), endDate: toDateKey(end) };
}

function formatDateLabel(dateKey, options = { day: "numeric", month: "short" }) {
	if (!dateKey) return "Select date";
	return new Intl.DateTimeFormat("en-GB", options).format(new Date(`${dateKey}T12:00:00`));
}

function DateRangePicker({ value, onApply }) {
	const [isOpen, setIsOpen] = useState(false);
	const [draft, setDraft] = useState(value);
	const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
	const [compareRange, setCompareRange] = useState("Same day last week");

	const calendarStart = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
	const calendarOffset = (calendarStart.getDay() + 6) % 7;
	const calendarDayCount = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
	const calendarCells = [...Array(calendarOffset).fill(null), ...Array.from({ length: calendarDayCount }, (_, index) => index + 1)];
	while (calendarCells.length % 7 !== 0) calendarCells.push(null);
	const dateLabel = value.preset === "Today"
		? `Today · ${formatDateLabel(value.startDate, { weekday: "short", day: "numeric", month: "short" })}`
		: value.preset === "Custom range"
			? `${formatDateLabel(value.startDate)} – ${formatDateLabel(value.endDate)}`
			: value.preset;

	const openPicker = () => {
		setDraft(value);
		setIsOpen((open) => !open);
	};

	const setPreset = (preset) => {
		const nextRange = rangeForPreset(preset);
		setDraft(nextRange);
		setCalendarMonth(new Date(`${nextRange.startDate}T12:00:00`));
	};

	const selectCalendarDay = (day) => {
		if (!day) return;
		const dateKey = toDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
		setDraft((current) => {
			if (current.preset !== "Custom range" || !current.startDate || current.endDate) {
				return { preset: "Custom range", startDate: dateKey, endDate: "" };
			}
			return dateKey < current.startDate
				? { preset: "Custom range", startDate: dateKey, endDate: current.startDate }
				: { preset: "Custom range", startDate: current.startDate, endDate: dateKey };
		});
	};

	return (
		<div className="relative">
			<button type="button" aria-expanded={isOpen} aria-haspopup="dialog" onClick={openPicker} className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#e3ddd5] bg-white px-2 text-[9px] font-medium text-[#39332e] hover:bg-[#faf8f5]">
				<span aria-hidden="true">▦</span>{dateLabel}<span aria-hidden="true">⌄</span>
			</button>
			{isOpen && (
				<div role="dialog" aria-label="Choose date range" onKeyDown={(event) => event.key === "Escape" && setIsOpen(false)} className="absolute right-0 top-9 z-40 w-[490px] overflow-hidden rounded-[10px] border border-[#e8e2da] bg-white shadow-[0_14px_36px_rgba(35,29,22,0.2)] max-[560px]:fixed max-[560px]:left-3 max-[560px]:right-3 max-[560px]:top-20 max-[560px]:w-auto">
					<div className="grid grid-cols-[155px_1fr] max-[560px]:grid-cols-1">
						<div className="border-r border-[#eee9e2] p-2 max-[560px]:border-b max-[560px]:border-r-0">
							{["Today", "Yesterday", "Last 7 days", "Last 30 days", "This month", "Last month"].map((preset) => (
								<button key={preset} type="button" onClick={() => setPreset(preset)} className={`flex h-8 w-full items-center justify-between rounded-[6px] px-2 text-left text-[9px] hover:bg-[#f6f3ee] ${draft.preset === preset ? "bg-[#f5f1eb] font-semibold" : ""}`}>
									{preset}{draft.preset === preset && <span aria-hidden="true">✓</span>}
								</button>
							))}
							<button type="button" onClick={() => setDraft({ preset: "Custom range", startDate: "", endDate: "" })} className={`mt-1 h-8 w-full border-t border-[#eee9e2] px-2 pt-1 text-left text-[9px] hover:text-[#a13d0b] ${draft.preset === "Custom range" ? "font-semibold text-[#a13d0b]" : ""}`}>Custom range…</button>
						</div>
						<div className="p-3">
							<div className="mb-2 flex items-center justify-between">
								<button type="button" aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))} className="grid h-6 w-6 place-items-center rounded hover:bg-[#f6f3ee]">‹</button>
								<h3 className="text-[10px] font-bold">{new Intl.DateTimeFormat("en", { month: "long", year: "numeric" }).format(calendarMonth)}</h3>
								<button type="button" aria-label="Next month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))} className="grid h-6 w-6 place-items-center rounded hover:bg-[#f6f3ee]">›</button>
							</div>
							<div className="grid grid-cols-7 text-center">
								{["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((day) => <span key={day} className="py-1 text-[7px] font-semibold text-[#827b74]">{day}</span>)}
								{calendarCells.map((day, index) => {
									const dayKey = day ? toDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day)) : "";
									const inRange = dayKey && draft.startDate && draft.endDate && dayKey >= draft.startDate && dayKey <= draft.endDate;
									const selected = dayKey && (dayKey === draft.startDate || dayKey === draft.endDate);
									return <button key={`${day ?? "blank"}-${index}`} type="button" disabled={!day} onClick={() => selectCalendarDay(day)} className={`mx-auto grid h-7 w-7 place-items-center rounded-[6px] text-[9px] ${selected ? "bg-[#201e1b] font-semibold text-white" : inRange ? "bg-[#f2eee8]" : day ? "hover:bg-[#f6f3ee]" : ""}`}>{day || ""}</button>;
								})}
							</div>
						</div>
					</div>
					<div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#eee9e2] px-3 py-2">
						<label className="flex items-center gap-2 text-[9px] text-[#514c46]">Compare with
							<select value={compareRange} onChange={(event) => setCompareRange(event.target.value)} className="h-7 rounded-[6px] border border-[#e3ddd5] bg-white px-2 text-[9px] outline-none focus:border-[#c7470a]">
								{["Same day last week", "Previous period", "No comparison"].map((option) => <option key={option}>{option}</option>)}
							</select>
						</label>
						<div className="flex items-center gap-1.5">
							<button type="button" onClick={() => { setDraft(value); setIsOpen(false); }} className="h-7 rounded-[6px] px-2 text-[9px] hover:bg-[#f6f3ee]">Cancel</button>
							<button type="button" onClick={() => { onApply(draft); setIsOpen(false); }} disabled={!draft.startDate || !draft.endDate} className="h-7 rounded-[6px] bg-[#c7470a] px-3 text-[9px] font-semibold text-white hover:bg-[#b94309] disabled:cursor-not-allowed disabled:bg-[#d3aaa0]">Apply</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

export default DateRangePicker;
