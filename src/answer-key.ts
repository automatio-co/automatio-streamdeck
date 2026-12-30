import streamDeck, {
	SingletonAction,
	type DidReceiveSettingsEvent,
	type KeyAction,
	type KeyDownEvent,
	type KeyUpEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
} from '@elgato/streamdeck'
import { Api, ApiError } from './api.js'
import type { Outcome } from './jobs.js'
import { answerPicture, asImage, idlePicture, problemPicture, workingPicture } from './picture.js'

export type KeySettings = {
	label?: string
}

export type GlobalSettings = {
	apiKey?: string
}

const HOLD_MS = 600
const TICK_MS = 1_000

type Face =
	| { kind: 'idle' }
	| { kind: 'working'; since: number }
	| { kind: 'answer'; text: string }
	| { kind: 'problem'; text: string }

/** What one key shows. It outlives the key on the screen: a page change must not lose a running task. */
interface KeyState {
	face: Face
	label: string
	/** Opened when the key is held down. */
	url: string | undefined
	key: KeyAction<any> | undefined
	hold: NodeJS.Timeout | undefined
	tick: NodeJS.Timeout | undefined
}

function pictureOf({ face, label }: KeyState): string {
	switch (face.kind) {
		case 'idle':
			return idlePicture(label)
		case 'working':
			return workingPicture(label, Math.round((Date.now() - face.since) / 1000))
		case 'answer':
			return answerPicture(label, face.text)
		case 'problem':
			return problemPicture(face.text)
	}
}

/** The service explains a refused key for programmers; on a key a person reads it. */
export function messageOf(error: unknown): string {
	if (error instanceof ApiError && error.status === 401) return 'The API key was not accepted'
	return error instanceof Error ? error.message : String(error)
}

const isWebAddress = (url: string): boolean => /^https?:\/\//i.test(url)

/** A key that does one job when it is pressed, shows the answer, and opens the details when it is held down. */
export abstract class AnswerKey<T extends KeySettings> extends SingletonAction<T> {
	readonly #states = new Map<string, KeyState>()

	/** The reason why the key cannot work yet, or nothing. */
	protected abstract missing(settings: T): string | undefined

	protected abstract work(api: Api, settings: T, setUrl: (url: string) => void): Promise<Outcome>

	override onWillAppear(ev: WillAppearEvent<T>): void {
		if (!ev.action.isKey()) return
		const state = this.#stateOf(ev.action.id)
		state.key = ev.action
		state.label = ev.payload.settings.label?.trim() ?? ''
		this.#show(state)
	}

	override onWillDisappear(ev: WillDisappearEvent<T>): void {
		const state = this.#states.get(ev.action.id)
		if (!state) return
		clearTimeout(state.hold)
		clearInterval(state.tick)
		state.key = undefined
		if (state.face.kind === 'idle') this.#states.delete(ev.action.id)
	}

	override onDidReceiveSettings(ev: DidReceiveSettingsEvent<T>): void {
		const state = this.#stateOf(ev.action.id)
		state.label = ev.payload.settings.label?.trim() ?? ''
		if (state.face.kind === 'problem') state.face = { kind: 'idle' }
		this.#show(state)
	}

	override onKeyDown(ev: KeyDownEvent<T>): void {
		const state = this.#stateOf(ev.action.id)
		clearTimeout(state.hold)
		state.hold = setTimeout(() => {
			state.hold = undefined
			if (state.url && isWebAddress(state.url)) void streamDeck.system.openUrl(state.url)
			else void ev.action.showAlert()
		}, HOLD_MS)
	}

	override async onKeyUp(ev: KeyUpEvent<T>): Promise<void> {
		const state = this.#stateOf(ev.action.id)
		// Held long enough: the page is open, and letting go must not start the job as well.
		if (!state.hold) return
		clearTimeout(state.hold)
		state.hold = undefined
		if (state.face.kind === 'working') return
		await this.#run(state, ev.payload.settings)
	}

	async #run(state: KeyState, settings: T): Promise<void> {
		state.url = undefined
		state.face = { kind: 'working', since: Date.now() }
		this.#show(state)
		try {
			const { apiKey } = await streamDeck.settings.getGlobalSettings<GlobalSettings>()
			const missing = apiKey?.trim() ? this.missing(settings) : 'Add your API key in the settings of the key'
			if (missing) throw new Error(missing)
			const outcome = await this.work(new Api(apiKey ?? ''), settings, (url) => {
				state.url = url
			})
			state.url = outcome.url
			state.face = { kind: 'answer', text: outcome.answer }
		} catch (error) {
			const message = messageOf(error)
			streamDeck.logger.warn(message)
			state.face = { kind: 'problem', text: message }
			void state.key?.showAlert()
		}
		this.#show(state)
	}

	#stateOf(id: string): KeyState {
		let state = this.#states.get(id)
		if (!state) {
			state = { face: { kind: 'idle' }, label: '', url: undefined, key: undefined, hold: undefined, tick: undefined }
			this.#states.set(id, state)
		}
		return state
	}

	#show(state: KeyState): void {
		clearInterval(state.tick)
		const draw = (): void => void state.key?.setImage(asImage(pictureOf(state)))
		draw()
		if (state.face.kind === 'working' && state.key) state.tick = setInterval(draw, TICK_MS)
	}
}
