// Puts the two actions on the first keys of the deck in the real app.
import { connect } from './mcp.mjs'

const mcp = connect()
await mcp.start()
const context = await mcp.call('app_get_context')
console.log(JSON.stringify(context))
const layer_id = context.layer.id
const place = (action, col, settings) =>
	mcp.call('action_place', { action_type: `ai.automatio.agent.${action}`, layer_id, col, row: 0, settings })
console.log(JSON.stringify(await mcp.call('plugin_list_action_types', { PluginUUID: 'ai.automatio.agent' })))
await place('task', 0, { label: 'My site', goal: 'Open https://example.com and say if the page works. Answer OK or DOWN.', words: 3 })
await place('search', 1, { label: 'Weather', query: 'weather in Tallinn tomorrow' })
console.log(JSON.stringify(await mcp.call('app_get_context')))
mcp.close()
