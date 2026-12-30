import streamDeck from '@elgato/streamdeck'
import { AnswerKey, messageOf, type GlobalSettings, type KeySettings } from './answer-key.js'
import { Api } from './api.js'
import { runTask, search, type Outcome } from './jobs.js'

type TaskSettings = KeySettings & {
	goal?: string
	words?: number
}

type SearchSettings = KeySettings & {
	query?: string
}

const DEFAULT_WORDS = 8

class RunTask extends AnswerKey<TaskSettings> {
	override readonly manifestId = 'ai.automatio.agent.task'

	protected missing(settings: TaskSettings): string | undefined {
		return settings.goal?.trim() ? undefined : 'Write a task in the settings of the key'
	}

	protected work(api: Api, settings: TaskSettings, setUrl: (url: string) => void): Promise<Outcome> {
		return runTask(api, settings.goal ?? '', Number(settings.words) || DEFAULT_WORDS, setUrl)
	}
}

class SearchWeb extends AnswerKey<SearchSettings> {
	override readonly manifestId = 'ai.automatio.agent.search'

	protected missing(settings: SearchSettings): string | undefined {
		return settings.query?.trim() ? undefined : 'Write a search in the settings of the key'
	}

	protected work(api: Api, settings: SearchSettings): Promise<Outcome> {
		return search(api, settings.query ?? '')
	}
}

/** The button "Test the key" in the settings. */
streamDeck.ui.onSendToPlugin(async (ev) => {
	if (ev.payload !== 'testKey') return
	const { apiKey } = await streamDeck.settings.getGlobalSettings<GlobalSettings>()
	const message = await new Api(apiKey ?? '').testKey().then(
		() => 'The key works',
		messageOf
	)
	await streamDeck.ui.sendToPropertyInspector({ keyTest: message })
})

streamDeck.logger.setLevel('trace')
streamDeck.actions.registerAction(new RunTask())
streamDeck.actions.registerAction(new SearchWeb())
streamDeck.connect()
