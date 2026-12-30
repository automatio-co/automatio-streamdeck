export const BASE_URL = 'https://automatio.ai'

export const NO_KEY = 'Add your API key in the settings of the key'

const REQUEST_TIMEOUT_MS = 90_000

export type TaskStatus = 'running' | 'awaiting_input' | 'completed' | 'failed' | 'cancelled'

export interface Task {
	jobId: string
	status: TaskStatus
	result?: string | null
	/** Set when the service keeps the result back, for example because the task read private mail. */
	resultWithheld?: string
}

export interface SearchHit {
	title: string
	url: string
	description?: string
}

/** A call the service refused, or that got no answer (`status` is then undefined). */
export class ApiError extends Error {
	readonly status: number | undefined

	constructor(message: string, status?: number) {
		super(message)
		this.name = 'ApiError'
		this.status = status
	}

	/** True when the same call can work a moment later. */
	get isPassing(): boolean {
		return this.status === undefined || this.status === 429 || this.status >= 500
	}
}

function readJson(text: string): any {
	try {
		return JSON.parse(text)
	} catch {
		return undefined
	}
}

export class Api {
	readonly #key: string

	constructor(key: string) {
		this.#key = key.trim()
	}

	async #call(path: string, body?: object): Promise<any> {
		if (!this.#key) throw new ApiError(NO_KEY)

		let response: Response
		let text: string
		try {
			response = await fetch(`${BASE_URL}${path}`, {
				method: body ? 'POST' : 'GET',
				headers: { Authorization: `Bearer ${this.#key}`, 'Content-Type': 'application/json' },
				body: body ? JSON.stringify(body) : null,
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			})
			text = await response.text()
		} catch {
			throw new ApiError('Could not reach automatio.ai')
		}

		const answer = readJson(text)
		if (!response.ok) {
			const said = typeof answer?.error === 'string' ? answer.error : `automatio.ai answered with ${response.status}`
			const action = answer?.remedy?.action
			throw new ApiError(typeof action === 'string' ? `${said}. ${action}` : said, response.status)
		}
		if (!answer || typeof answer !== 'object')
			throw new ApiError('automatio.ai sent an answer that cannot be read', 502)
		return answer
	}

	/** Costs nothing: the call that tests the key. */
	async testKey(): Promise<void> {
		await this.#call('/api/v1/me')
	}

	/** The same `requestId` again gives back the task of the first call, never a second one. */
	async startTask(goal: string, requestId: string): Promise<Task> {
		return this.#call('/api/v1/agent', { goal, idempotencyKey: requestId })
	}

	async getTask(jobId: string): Promise<Task> {
		return this.#call(`/api/v1/agent/${encodeURIComponent(jobId)}`)
	}

	async search(query: string): Promise<SearchHit[]> {
		const answer = await this.#call('/api/v1/tools/web_search', { query })
		return answer.data?.results ?? []
	}
}
