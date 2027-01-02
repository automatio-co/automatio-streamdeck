import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { startApi, startStreamDeck, until } from './stream-deck.mjs'

let api
let deck
before(async () => {
	api = await startApi()
	deck = await startStreamDeck(api.url, { apiKey: 'good-key' })
})
after(async () => {
	await deck?.close()
	api?.close()
})

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('a press starts one task, shows the time and then the answer', async () => {
	const key = deck.key('task', 'a', { goal: 'Look at the page', label: 'My site', words: 3 })
	key.appear()
	await until('the label', () => key.words() === 'My site')
	key.press()
	await until('the working picture', () => key.words().includes('0:00'))
	key.press()
	await until('the time to move', () => /0:0[12]/.test(key.words()))
	await until('the answer', () => key.words() === 'My site The page works')
	assert.equal(api.seen.starts, 1)
	assert.match(api.seen.bodies[0].goal, /^Look at the page\n\n.*at most 3 words\. .*=== TEXT ===/)
	assert.equal(key.alerts(), 0)

	key.down()
	await until('the page of the task', () => key.opened().includes('https://automatio.ai/chat/job-1'))
	key.up()
	await pause(200)
	assert.equal(api.seen.starts, 1, 'holding the key starts nothing')
	assert.equal(key.words(), 'My site The page works')
})

test('a page change does not lose a running task', async () => {
	const key = deck.key('task', 'b', { goal: 'Look again' })
	key.appear()
	key.press()
	await until('the working picture', () => key.words().includes('0:00'))
	key.disappear()
	await pause(1_200)
	const drawn = key.pictures().length
	await pause(3_000)
	assert.equal(key.pictures().length, drawn, 'nothing is drawn on a key that is not there')
	key.appear()
	await until('the answer', () => key.words() === 'The page works')
})

test('a start that failed for a moment is sent again as the same task', async () => {
	const key = deck.key('task', 'c', { goal: 'FLAKY start' })
	key.appear()
	key.press()
	await until('the answer', () => key.words() === 'The page works')
	const flaky = [...api.jobs.values()].filter((job) => job.goal.startsWith('FLAKY'))
	assert.equal(flaky.length, 1)
})

for (const [goal, words] of [
	['FAIL now', 'The task failed'],
	['ASK me', 'The agent has a question. Hold the key to answer'],
	['STOP now', 'The task was stopped'],
	['', 'Write a task in the settings of the key'],
])
	test(`a task that ends badly says why: ${goal || 'no task'}`, async () => {
		const key = deck.key('task', `bad-${goal}`, { goal })
		key.appear()
		key.press()
		await until('the reason', () => key.words() === words)
		await until('the alert', () => key.alerts() === 1)
		key.change({ goal: 'Better now' })
		await until('the mark again', () => key.words() === '')
	})

test('a search shows the first title, and holding opens it', async () => {
	const key = deck.key('search', 'd', { query: 'something' })
	key.appear()
	key.press()
	await until('the title', () => key.words() === 'First &lt;result&gt; &amp; more')
	key.down()
	await until('the page', () => key.opened().includes('https://example.com/first'))
	key.up()
	key.change({ query: 'nothing' })
	key.press()
	await until('the empty result', () => key.words() === 'Nothing found')
})

test('the settings can test the API key, and a wrong key is named', async () => {
	const key = deck.key('task', 'e', { goal: 'Look at the page' })
	key.appear()
	key.openSettings()
	const answers = () =>
		deck.messages.filter((message) => message.event === 'sendToPropertyInspector').map((message) => message.payload.keyTest)
	key.sendFromSettings('testKey')
	await until('a good key', () => answers().includes('The key works'))
	deck.setKey('wrong')
	key.sendFromSettings('testKey')
	await until('a wrong key', () => answers().includes('The API key was not accepted'))
	key.press()
	await until('the reason', () => key.words() === 'The API key was not accepted')
	deck.setKey('')
	key.press()
	await until('the missing key', () => key.words() === 'Add your API key in the settings of the key')
	deck.setKey('good-key')
})
