// A small stand-in for the Stream Deck app and one for the Automatio API.
import { spawn } from 'node:child_process'
import { cpSync, mkdtempSync, rmSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WebSocketServer } from 'ws'

const root = fileURLToPath(new URL('..', import.meta.url))

export const until = async (what, test, ms = 15_000) => {
	const end = Date.now() + ms
	for (;;) {
		const value = test()
		if (value) return value
		if (Date.now() > end) throw new Error(`Waited in vain for: ${what}`)
		await new Promise((resolve) => setTimeout(resolve, 20))
	}
}

export async function startApi(port = 0) {
	const jobs = new Map()
	const seen = { starts: 0, looks: 0, searches: 0, keyTests: 0, bodies: [], urls: [] }
	const server = createServer(async (request, response) => {
		let text = ''
		for await (const part of request) text += part
		const answer = (code, body) => {
			response.writeHead(code, { 'content-type': 'application/json' })
			response.end(JSON.stringify(body))
		}
		seen.urls.push(`${request.url} ${request.headers.authorization === 'Bearer good-key'}`)
		if (request.url === '/seen') return answer(200, seen)
		if (request.headers.authorization !== 'Bearer good-key') return answer(401, { error: 'Invalid API key' })
		if (request.url === '/api/v1/me') {
			seen.keyTests++
			return answer(200, { ok: true })
		}
		if (request.url === '/api/v1/tools/web_search') {
			const { query } = JSON.parse(text)
			seen.searches++
			const results = query === 'nothing' ? [] : [{ title: process.env.TITLE ?? 'First <result> & more', url: 'https://example.com/first' }]
			return answer(200, { data: { results } })
		}
		if (request.url === '/api/v1/agent') {
			const body = JSON.parse(text)
			seen.starts++
			seen.bodies.push(body)
			const known = [...jobs.values()].find((job) => job.key === body.idempotencyKey)
			const job = known ?? { jobId: `job-${jobs.size + 1}`, key: body.idempotencyKey, goal: body.goal, looks: 0 }
			jobs.set(job.jobId, job)
			if (body.goal.startsWith('FLAKY') && !known) return answer(503, { error: 'Busy' })
			return answer(202, { jobId: job.jobId, status: 'running' })
		}
		const job = jobs.get(request.url.split('/').pop())
		if (!job) return answer(404, { error: 'Job not found' })
		seen.looks++
		const word = job.goal.split(/\s/)[0]
		const end = { FAIL: 'failed', ASK: 'awaiting_input', STOP: 'cancelled' }[word] ?? 'completed'
		answer(200, { jobId: job.jobId, status: end, result: end === 'completed' ? `I have the facts. Here is the text:\n\n=== TEXT ===\n\n${process.env.ANSWER ?? 'The page works'}` : null })
	})
	await new Promise((resolve) => server.listen(port, '127.0.0.1', resolve))
	return { url: `http://127.0.0.1:${server.address().port}`, jobs, seen, close: () => server.close() }
}

export async function startStreamDeck(apiUrl, { apiKey } = {}) {
	const folder = mkdtempSync(join(tmpdir(), 'streamdeck-test-'))
	cpSync(join(root, 'ai.automatio.agent.sdPlugin'), folder, { recursive: true })
	const server = new WebSocketServer({ port: 0, host: '127.0.0.1' })
	await new Promise((resolve) => server.once('listening', resolve))
	const messages = []
	let globalSettings = apiKey ? { apiKey } : {}
	let socket
	server.on('connection', (connection) => {
		socket = connection
		connection.on('message', (raw) => {
			const message = JSON.parse(raw)
			messages.push(message)
			if (message.event === 'getGlobalSettings')
				connection.send(
					JSON.stringify({ event: 'didReceiveGlobalSettings', id: message.id, payload: { settings: globalSettings } })
				)
		})
	})
	const info = {
		application: { font: 'Arial', language: 'en', platform: 'windows', platformVersion: '10', version: '7.1.0.0' },
		colors: {},
		devicePixelRatio: 2,
		devices: [{ id: 'deck', name: 'Deck', size: { columns: 5, rows: 3 }, type: 0 }],
		plugin: { uuid: 'ai.automatio.agent', version: '1.0.0.0' },
	}
	const child = spawn(
		process.execPath,
		['--import', new URL('redirect.mjs', import.meta.url).href, 'bin/plugin.js', '-port', String(server.address().port), '-pluginUUID', 'plugin', '-registerEvent', 'registerPlugin', '-info', JSON.stringify(info)],
		{ cwd: folder, env: { ...process.env, TEST_API: apiUrl }, stdio: ['ignore', 'inherit', 'inherit'] }
	)
	await until('the plugin to register', () => messages.find((message) => message.event === 'registerPlugin'))

	const send = (event, action, context, settings, more = {}) =>
		socket.send(
			JSON.stringify({
				event,
				action,
				context,
				device: 'deck',
				payload: { settings, controller: 'Keypad', coordinates: { column: 0, row: 0 }, isInMultiAction: false, resources: {}, ...more },
			})
		)

	return {
		messages,
		setKey: (value) => {
			globalSettings = { apiKey: value }
		},
		key(name, context, settings) {
			const action = `ai.automatio.agent.${name}`
			const pictures = () =>
				messages
					.filter((message) => message.event === 'setImage' && message.context === context)
					.map((message) => decodeURIComponent(message.payload.image.split(',').slice(1).join(',')))
			return {
				appear: () => send('willAppear', action, context, settings),
				disappear: () => send('willDisappear', action, context, settings),
				change: (next) => send('didReceiveSettings', action, context, (settings = next)),
				down: () => send('keyDown', action, context, settings),
				up: () => send('keyUp', action, context, settings),
				press() {
					this.down()
					this.up()
				},
				pictures,
				/** The words on the key now. */
				words: () => [...(pictures().at(-1) ?? '').matchAll(/<text[^>]*>([^<]*)</g)].map((match) => match[1]).join(' '),
				alerts: () => messages.filter((message) => message.event === 'showAlert' && message.context === context).length,
				opened: () => messages.filter((message) => message.event === 'openUrl').map((message) => message.payload.url),
				sendFromSettings: (payload) =>
					socket.send(JSON.stringify({ event: 'sendToPlugin', action, context, payload })),
				openSettings: () =>
					socket.send(JSON.stringify({ event: 'propertyInspectorDidAppear', action, context, device: 'deck' })),
			}
		},
		async close() {
			const ended = new Promise((resolve) => child.once('exit', resolve))
			child.kill()
			await ended
			server.close()
			rmSync(folder, { recursive: true, force: true })
		},
	}
}
