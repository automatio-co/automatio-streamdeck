import { randomUUID } from 'node:crypto'
import { ApiError, BASE_URL, type Api, type Task } from './api.js'

export interface Outcome {
	answer: string
	/** The page that shows more. */
	url?: string
}

const LONGEST_RUN_MS = 3 * 60 * 60 * 1000
const START_ATTEMPTS = 3
const NOTES_LIMIT = 200

const pauseByAge = (runningForMs: number): number => (runningForMs < 60_000 ? 3_000 : 10_000)

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

export const taskPage = (jobId: string): string => `${BASE_URL}/chat/${encodeURIComponent(jobId)}`

/** An agent can begin with a remark about its work. The line separates that from the answer. */
const LINE = /^[ \t*`]*={3,}[ \t]*TEXT[ \t]*={3,}[ \t*`]*$/im

function textOnly(result: string): string {
	const line = LINE.exec(result)
	if (!line) return result.trim()
	return result.slice(line.index + line[0].length).trim() || result.slice(0, line.index).trim()
}

export function goalWithLimit(goal: string, words: number): string {
	return `${goal.trim()}\n\nThe answer is shown on a small key. Give only the answer, as plain text without Markdown and without links, in at most ${words} words. Write a line that holds only === TEXT === directly before the answer: what stands above that line is not shown.`
}

async function start(api: Api, goal: string): Promise<Task> {
	const requestId = randomUUID()
	for (let attempt = 1; ; attempt++) {
		try {
			return await api.startTask(goal, requestId)
		} catch (error) {
			if (attempt === START_ATTEMPTS || !(error instanceof ApiError && error.isPassing)) throw error
			await sleep(3_000 * attempt)
		}
	}
}

/** Starts a task and follows it to its end. `onStart` gets the page of the task as soon as it is known. */
export async function runTask(api: Api, goal: string, words: number, onStart: (url: string) => void): Promise<Outcome> {
	const since = Date.now()
	let task = await start(api, goalWithLimit(goal, words))
	const url = taskPage(task.jobId)
	const { jobId } = task
	onStart(url)
	while (task.status === 'running') {
		const age = Date.now() - since
		if (age > LONGEST_RUN_MS) throw new Error('No answer after 3 hours. Hold the key to look')
		await sleep(pauseByAge(age))
		try {
			task = await api.getTask(jobId)
		} catch (error) {
			if (!(error instanceof ApiError && error.isPassing)) throw error
		}
	}
	if (task.status === 'awaiting_input') throw new Error('The agent has a question. Hold the key to answer')
	if (task.status === 'cancelled') throw new Error('The task was stopped')
	const answer = textOnly(task.result ?? '')
	if (task.status === 'failed') throw new Error(answer?.slice(0, NOTES_LIMIT) || 'The task failed')
	if (!answer) throw new Error(task.resultWithheld ?? 'The task ended without an answer')
	return { answer, url }
}

export async function search(api: Api, query: string): Promise<Outcome> {
	const [first] = await api.search(query.trim())
	if (!first) throw new Error('Nothing found')
	return { answer: first.title, url: first.url }
}
