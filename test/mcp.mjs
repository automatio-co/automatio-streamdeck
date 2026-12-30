// Talks to the MCP server that comes with the Stream Deck app.
import { spawn } from 'node:child_process'

export function connect(program = 'C:\\Program Files\\Elgato\\StreamDeck\\streamdeck-mcp.exe') {
	const child = spawn(program, [], { stdio: ['pipe', 'pipe', 'inherit'] })
	const waiting = new Map()
	let next = 0
	let buffer = ''
	child.stdout.on('data', (data) => {
		buffer += data
		const lines = buffer.split('\n')
		buffer = lines.pop()
		for (const line of lines.filter((text) => text.trim())) {
			const message = JSON.parse(line)
			waiting.get(message.id)?.(message)
			waiting.delete(message.id)
		}
	})
	const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
	const ask = (method, params) =>
		new Promise((resolve, reject) => {
			const id = ++next
			const timer = setTimeout(() => reject(new Error(`${method} got no answer`)), 20_000)
			waiting.set(id, (message) => {
				clearTimeout(timer)
				if (message.error) reject(new Error(JSON.stringify(message.error)))
				else resolve(message.result)
			})
			send({ id, method, params })
		})
	let generation
	const call = async (name, args = {}) => {
		const result = await ask('tools/call', { name, arguments: generation ? { generation_id: generation, ...args } : args })
		if (result.isError) throw new Error(`${name}: ${JSON.stringify(result.content)}`)
		return result.structuredContent ?? JSON.parse(result.content[0].text)
	}
	return {
		call,
		tools: async () => (await ask('tools/list', {})).tools,
		async start() {
			await ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } })
			send({ method: 'notifications/initialized' })
			const answer = await call('generation_start', { task_description: 'Place two actions of one plugin on a page to test them.' })
			generation = answer.generation_id
		},
		close: () => child.kill(),
	}
}
