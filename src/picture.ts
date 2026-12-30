import { fit } from './text.js'

const SIZE = 144

const MARK =
	'<defs><linearGradient id="l" x1="270" y1="105" x2="120" y2="395" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#d3f3ff"/><stop offset=".35" stop-color="#a9b8ff"/><stop offset=".68" stop-color="#9a3dfb"/><stop offset="1" stop-color="#8a00f5"/></linearGradient><linearGradient id="r" x1="290" y1="140" x2="410" y2="395" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5a0cf5"/><stop offset=".38" stop-color="#f01fe6"/><stop offset=".7" stop-color="#ff8cb4"/><stop offset="1" stop-color="#ffc7a6"/></linearGradient></defs><path fill="url(#r)" d="M302 118 308 127 442 380c5 10-2 19-12 19h-58c-12 0-22-6-28-17l-84-160-8-6z"/><path fill="url(#l)" d="M243 100h30c15 0 28 9 35 27L172 382c-6 11-16 17-28 17H84c-10 0-16-9-11-19L207 122c7-14 20-22 36-22z"/>'

const mark = (x: number, y: number, size: number): string =>
	`<g transform="translate(${x} ${y}) scale(${size / 396}) translate(-60 -52)">${MARK}</g>`

const escapeXml = (text: string): string =>
	text
		// Characters that XML does not allow would make the whole picture unreadable.
		.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')

function block(text: string, top: number, height: number, color: string, sizes: readonly number[]): string {
	const { size, lines } = fit(text, SIZE - 14, height, sizes)
	const step = size * 1.15
	const first = top + (height - lines.length * step) / 2 + size * 0.92
	return lines
		.map(
			(line, index) =>
				`<text x="72" y="${(first + index * step).toFixed(1)}" font-family="Arial, Helvetica, sans-serif" font-weight="bold" font-size="${size}" fill="${color}" text-anchor="middle">${escapeXml(line)}</text>`
		)
		.join('')
}

const frame = (background: string, inside: string): string =>
	`<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}"><rect width="${SIZE}" height="${SIZE}" fill="${background}"/>${inside}</svg>`

const SMALL = [20, 18, 16]
const LARGE = [40, 34, 29, 25, 22, 20, 18]

export const idlePicture = (label: string): string =>
	frame('#0b0b10', label ? mark(42, 14, 60) + block(label, 80, 58, '#ffffff', [24, 21, 18]) : mark(32, 32, 80))

export function workingPicture(label: string, seconds: number): string {
	const time = `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`
	return frame(
		'#3b0a78',
		mark(52, 10, 40) + block(time, 52, 44, '#ffffff', [34]) + block(label || 'Working', 98, 42, '#d9c8ff', SMALL)
	)
}

export const answerPicture = (label: string, answer: string): string =>
	frame(
		'#0b0b10',
		label
			? block(label, 4, 24, '#b79cff', [17]) + block(answer, 30, 108, '#ffffff', LARGE)
			: block(answer, 6, 132, '#ffffff', LARGE)
	)

export const problemPicture = (message: string): string =>
	frame('#5c1111', block(message, 6, 132, '#ffffff', [24, 21, 18, 16]))

/** The form in which Stream Deck takes a picture. */
export const asImage = (svg: string): string => `data:image/svg+xml;charset=utf8,${encodeURIComponent(svg)}`
