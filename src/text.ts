/** Rough width of a character in a bold sans serif font, in parts of the font size. */
function widthOf(character: string): number {
	const code = character.codePointAt(0) ?? 0
	if (code >= 0x1100) return 1.05
	if ("iljI.,:;'|!".includes(character)) return 0.3
	if ('frt()[]-/ '.includes(character)) return 0.38
	if ('mwMW@%'.includes(character)) return 0.92
	if (character >= 'A' && character <= 'Z') return 0.72
	return 0.58
}

const measure = (text: string): number => [...text].reduce((sum, character) => sum + widthOf(character), 0)

/** Breaks text into lines that are at most `limit` wide (in parts of the font size). */
export function wrap(text: string, limit: number): string[] {
	const lines: string[] = []
	let line = ''
	const push = (): void => {
		if (line) lines.push(line)
		line = ''
	}
	for (const paragraph of text.split('\n')) {
		for (const word of paragraph.split(/\s+/).filter(Boolean)) {
			if (measure(line ? `${line} ${word}` : word) <= limit) {
				line = line ? `${line} ${word}` : word
				continue
			}
			push()
			for (const character of word) {
				if (line && measure(line + character) > limit) push()
				line += character
			}
		}
		push()
	}
	return lines
}

export interface Fitted {
	size: number
	lines: string[]
}

/** The largest font size at which the whole text fits; at the smallest size the rest is cut off with "…". */
export function fit(text: string, width: number, height: number, sizes: readonly number[]): Fitted {
	const smallest = sizes[sizes.length - 1] ?? 16
	for (const size of sizes) {
		const lines = wrap(text, width / size)
		const isWhole = !text.split(/\s+/).some((word) => measure(word) > width / size)
		if (lines.length * size * 1.15 <= height && (isWhole || size === smallest)) return { size, lines }
	}
	const room = Math.floor(height / (smallest * 1.15))
	const lines = wrap(text, width / smallest).slice(0, room)
	const last = [...(lines[room - 1] ?? '')]
	while (last.length && measure(`${last.join('')}…`) > width / smallest) last.pop()
	lines[room - 1] = `${last.join('').trimEnd()}…`
	return { size: smallest, lines }
}
