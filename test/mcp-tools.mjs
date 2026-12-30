import { spawn } from 'node:child_process'
const child = spawn(process.argv[2], [], { stdio: ['pipe', 'pipe', 'inherit'] })
let buffer = ''
const send = (message) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`)
child.stdout.on('data', (data) => {
	buffer += data
	for (const line of buffer.split('\n').slice(0, -1)) {
		const message = JSON.parse(line)
		if (message.id === 1) {
			send({ method: 'notifications/initialized' })
			send({ id: 2, method: 'tools/list' })
		}
		if (message.id === 2) {
			console.log(JSON.stringify(message.result ?? message.error, null, 1))
			process.exit()
		}
	}
	buffer = buffer.slice(buffer.lastIndexOf('\n') + 1)
})
send({ id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } })
setTimeout(() => process.exit(1), 20_000)
